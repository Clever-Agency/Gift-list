import { useEffect } from "react";
import { subscribeForeground } from "@/app-version/foreground";
import type { CommunitySession } from "@/community/community-session";
import { contactsAvailable, getContactsAccess } from "@/platform/contacts";

export function useContactPermission(session: CommunitySession | null) {
  useEffect(function observeNativePermission() {
    if (session === null || !contactsAvailable()) return;
    const activeSession = session;
    let active = true;
    let latest = 0;

    async function check() {
      const id = ++latest;
      const since = activeSession.getPermissionRevision();
      try {
        const access = await getContactsAccess();
        if (!active || id !== latest || since !== activeSession.getPermissionRevision()) return;
        activeSession.observeAccess(access);
        await activeSession.clearRestrictedContacts();
      } catch {
        // Если ОС временно не отвечает, повторяем проверку при возвращении.
      }
    }

    void check();
    const unsubscribe = subscribeForeground(check);
    return function stopObserving() {
      active = false;
      unsubscribe();
    };
  }, [session]);
}
