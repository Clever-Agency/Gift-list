import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import type { UserSearchCard } from "@gift-list/contracts";
import { subscribeForeground } from "@/app-version/foreground";
import type { CommunitySession } from "@/community/community-session";
import { getContactsAccess, readContactPhones } from "@/platform/contacts";

type ContactCheck = "initial" | "request" | "refresh" | "foreground";
type ContactPhase =
  | "checking" | "ask" | "denied" | "syncing" | "ready"
  | "syncError" | "clearError" | "rateLimited";

export function useContactsDiscovery(session: CommunitySession, expireSession: () => Promise<boolean>) {
  const [phase, setPhase] = useState<ContactPhase>("checking");
  const [users, setUsers] = useState<UserSearchCard[]>([]);
  const [canAskAgain, setCanAskAgain] = useState(false);
  const focused = useRef<object | null>(null);
  const running = useRef(false);
  const shouldRecheck = useRef(false);
  const checkRef = useRef(checkContacts);

  useEffect(function useLatestCheck() {
    checkRef.current = checkContacts;
  });

  useEffect(function observePermission() {
    return session.subscribeRestriction(function hideRevokedMatches(access) {
      setUsers([]);
      setCanAskAgain(access === "deniedCanAsk");
      setPhase(access === "limited" ? "syncing" : "denied");
    });
  }, [session]);

  useFocusEffect(useCallback(function observeFocusedBook() {
    if (!session.isLive()) return;
    focused.current = {};
    void checkRef.current("initial");
    const unsubscribe = subscribeForeground(function checkOnReturn() {
      void checkRef.current("foreground");
    });
    return function stopObserving() {
      focused.current = null;
      unsubscribe();
    };
  }, [session]));

  async function checkContacts(intent: ContactCheck) {
    const owner = focused.current;
    if (owner === null) return;
    if (running.current) {
      if (intent === "foreground" || intent === "initial") shouldRecheck.current = true;
      return;
    }

    running.current = true;
    function ownsScreen() {
      return focused.current === owner && session.isLive();
    }
    try {
      const previousPermission = session.getPermissionRevision();
      const access = await getContactsAccess(intent === "request");
      if (!ownsScreen()) return;
      if (intent !== "request" && previousPermission !== session.getPermissionRevision()) {
        shouldRecheck.current = true;
        return;
      }
      session.observeAccess(access);
      if (access === "blocked" || access === "deniedCanAsk") {
        const cleared = await session.clearRestrictedContacts();
        if (ownsScreen() && !cleared && session.getAccess() === access) setPhase("clearError");
        return;
      }

      if (access === "ask") {
        setUsers([]);
        setPhase("ask");
        return;
      }

      const permission = session.getPermissionRevision();
      if (access === "limited") void session.clearRestrictedContacts();
      // Показываем последний успешный результат, пока ОС и сервер проверяют новый.
      if (intent === "initial") setUsers(session.getLastContacts());
      setPhase("syncing");
      const phones = await readContactPhones();
      if (!ownsScreen() || permission !== session.getPermissionRevision()) return;
      phones.sort();
      const result = await session.match(phones, permission, intent !== "refresh", ownsScreen);
      if (!ownsScreen() || permission !== session.getPermissionRevision() || result === null) return;
      if (result.ok) {
        setUsers(session.getLastContacts());
        setPhase("ready");
        return;
      }
      if ("code" in result && result.code === "UNAUTHENTICATED") await expireSession();
      if (ownsScreen()) {
        setPhase("code" in result && result.code === "RATE_LIMITED" ? "rateLimited" : "syncError");
      }
    } catch {
      const access = session.getAccess();
      if (ownsScreen() && access !== "blocked" && access !== "deniedCanAsk") setPhase("syncError");
    } finally {
      running.current = false;
      if (shouldRecheck.current && focused.current !== null && session.isLive()) {
        shouldRecheck.current = false;
        void checkRef.current("foreground");
      }
    }
  }

  return { phase, users, setUsers, canAskAgain, checkContacts };
}
