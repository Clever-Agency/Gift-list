import { createPeopleSession } from "./people-session";
import type { UserSearchCard } from "@gift-list/contracts";
import { clearContactMatches, matchContacts } from "@/api/contacts";
import { getContactsAccess, type ContactsAccess } from "@/platform/contacts";

// Сохранённые в памяти результаты переиспользуются при быстром возврате.
// Две фоновые сверки неизменившейся книги в час оставляют часть квоты для
// явного обновления и изменения книги. При отказе или выходе кэш очищается сразу.
const CONTACT_CACHE_MS = 30 * 60_000;
const CLEAR_RETRY_DELAYS = [1_000, 5_000, 15_000] as const;
type RestrictedAccess = "limited" | "deniedCanAsk" | "blocked";

export function createCommunitySession() {
  const people = createPeopleSession();
  let permissionRevision = 0;
  let access: ContactsAccess | null = null;
  let needsClear = false;
  let clearing: { permission: number; pending: Promise<boolean> } | null = null;
  let clearRetry: ReturnType<typeof setTimeout> | null = null;
  let clearRetries = 0;
  let matching: { permission: number; pending: ReturnType<typeof matchContacts> } | null = null;
  let cache: { users: UserSearchCard[]; revision: number; expiresAt: number } | null = null;
  let recentPhones: string[] | null = null;
  let forgetPhones: ReturnType<typeof setTimeout> | null = null;
  const restrictionListeners = new Set<(access: RestrictedAccess) => void>();

  function invalidateContacts() {
    if (forgetPhones !== null) clearTimeout(forgetPhones);
    forgetPhones = null;
    recentPhones = null;
    cache = null;
  }

  function stop() {
    people.stop();
    permissionRevision++;
    invalidateContacts();
    cancelClearRetry();
  }

  function observeAccess(next: ContactsAccess) {
    if (!people.isLive()) return;
    const denied = next === "blocked" || next === "deniedCanAsk";
    const narrowed = access === "all" && next === "limited";
    if (access !== next) {
      permissionRevision++;
      cancelClearRetry();
      clearRetries = 0;
      needsClear = denied || narrowed;
      if (needsClear) invalidateContacts();
    }
    access = next;
    if (denied || narrowed) {
      for (const listener of restrictionListeners) listener(next);
    }
  }

  function stillNeedsClear(expected: number) {
    return people.isLive() && needsClear && permissionRevision === expected;
  }

  function cancelClearRetry() {
    if (clearRetry !== null) clearTimeout(clearRetry);
    clearRetry = null;
  }

  function scheduleClearRetry(expected: number) {
    const delay = CLEAR_RETRY_DELAYS[clearRetries];
    if (!stillNeedsClear(expected) || clearRetry !== null || delay === undefined) return;
    clearRetries++;
    clearRetry = setTimeout(async function recheckPermission() {
      clearRetry = null;
      if (!stillNeedsClear(expected)) return;
      try {
        const next = await getContactsAccess();
        if (!stillNeedsClear(expected)) return;
        observeAccess(next);
        await clearRestrictedContacts();
      } catch {
        scheduleClearRetry(expected);
      }
    }, delay);
  }

  async function clearRestrictedContacts(): Promise<boolean> {
    const expected = permissionRevision;
    if (!stillNeedsClear(expected)) return true;
    if (clearing !== null) {
      const current = clearing;
      const result = await current.pending;
      return current.permission === permissionRevision ? result : clearRestrictedContacts();
    }

    cancelClearRetry();
    const pending = clearContactMatches(function stillOwnsClear() {
      return stillNeedsClear(expected);
    }).then(function cleared(result) { return result.ok; }, function failed() { return false; });
    clearing = { permission: expected, pending };
    const result = await pending;
    clearing = null;
    if (stillNeedsClear(expected)) {
      if (result) needsClear = false;
      else scheduleClearRetry(expected);
    }
    return result;
  }

  function getLastContacts() {
    return cache === null ? [] : people.reconcile(cache.users, cache.revision);
  }

  function reuseContacts(phones: string[]) {
    return cache !== null && Date.now() < cache.expiresAt &&
      recentPhones?.length === phones.length &&
      recentPhones.every((phone, index) => phone === phones[index]);
  }

  function rememberContacts(phones: string[], users: UserSearchCard[], atRevision: number) {
    if (forgetPhones !== null) clearTimeout(forgetPhones);
    recentPhones = phones;
    cache = { users, revision: atRevision, expiresAt: Date.now() + CONTACT_CACHE_MS };
    forgetPhones = setTimeout(function releaseNumbers() {
      recentPhones = null;
      forgetPhones = null;
    }, CONTACT_CACHE_MS);
  }

  return {
    ...people,
    stop,
    observeAccess,
    clearRestrictedContacts,
    getPermissionRevision() { return permissionRevision; },
    getAccess() { return access; },
    subscribeRestriction(listener: (state: RestrictedAccess) => void) {
      restrictionListeners.add(listener);
      return function unsubscribe() { restrictionListeners.delete(listener); };
    },
    getLastContacts,
    async match(phones: string[], atPermission: number, allowCached = true, isFocused?: () => boolean) {
      function shouldContinue() {
        return people.isLive() && atPermission === permissionRevision && (isFocused?.() ?? true);
      }
      if (!shouldContinue()) return null;

      // После сужения доступа сперва отзываем старый набор и лишь затем публикуем новый.
      if (!await clearRestrictedContacts()) return { ok: false, network: true } as const;
      await clearing?.pending;
      while (matching?.permission === atPermission) {
        await matching.pending.catch(function failedMatch() {});
      }
      if (!shouldContinue()) return null;
      if (allowCached && reuseContacts(phones)) {
        return { ok: true, data: { users: getLastContacts() } } as const;
      }

      const requestRevision = people.getRevision();
      const pending = matchContacts(phones, shouldContinue).then(function applyMatch(result) {
        if (result.ok && shouldContinue()) rememberContacts(phones, result.data.users, requestRevision);
        return result;
      });
      matching = { permission: atPermission, pending };
      try {
        const result = await pending;
        return shouldContinue() ? result : null;
      } finally {
        if (matching?.pending === pending) matching = null;
      }
    },
  };
}

export type CommunitySession = ReturnType<typeof createCommunitySession>;
