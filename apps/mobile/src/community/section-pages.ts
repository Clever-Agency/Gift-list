import type { CircleCard, CircleInvitesData } from "@gift-list/contracts";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import {
  fetchFriends,
  fetchInvites,
  fetchSubscribers,
  fetchSubscriptions,
} from "@/api/circle";
import { appendCirclePage } from "@/friends/circle-list";

/**
 * CLE-153/П5.4: one first page per list of «Сообщество», shared by every page of
 * the section. The page that owns a list shows this very answer, and the row of
 * five links above every page counts «Друзья (N)», «Я подписан (N)», «Мои
 * подписчики (N)» and «Запросы (N)» from the same answers — no second read of a
 * list and never more than its first page for a count.
 *
 * The store lives for the app session, not for one screen: moving between
 * `/community/friends`, `/community/following` and `/community/followers` shows
 * the stored rows at once and does not flash skeletons. The data does not live
 * forever either (CLE-153/П5.8): entering a page of the section quietly reads the
 * first pages again, so rows and counters catch up with the server while the
 * saved ones stay on screen until the answer. A list is read this way at most
 * once in `SECTION_REVALIDATE_MS` (П5.9), so walking between the pages of the
 * section is free. Another account (or a test) starts from an empty store, and an
 * action that changes a list either patches it in place or asks for the first
 * page again after the server has answered.
 *
 * «Запросы» reads both halves at once: the page shows the incoming and the
 * outgoing rows, and the section row counts the incoming ones from the same
 * answer.
 */
export type SectionListKey = "friends" | "following" | "followers";

/** One first page of a list: the rows, the full count and the cursor of the next one. */
export type SectionListState =
  | { status: "loading" }
  | { status: "error"; kind: "network" | "generic" }
  | {
      status: "ready";
      items: CircleCard[];
      total: number;
      nextCursor: string | null;
      loadingMore: boolean;
    };

/**
 * Both halves of «Запросы» and the incoming count of the badge (AD-10). The page
 * shows these rows and the section row counts the incoming ones from the same
 * answer, so no list is read twice (CLE-153/П5.5).
 */
export type SectionRequestsState =
  | { status: "loading" }
  | { status: "error"; kind: "network" | "generic" }
  | {
      status: "ready";
      incoming: CircleCard[];
      outgoing: CircleCard[];
      incomingCount: number;
      incomingCursor: string | null;
      outgoingCursor: string | null;
      loadingMore: boolean;
    };

export type SectionPages = {
  friends: SectionListState | null;
  following: SectionListState | null;
  followers: SectionListState | null;
  requests: SectionRequestsState | null;
};

export type SectionSnapshot = {
  pages: SectionPages;
  /** The server no longer knows the session: the mounted page must sign out. */
  expired: boolean;
};

/** The current first pages; a page reads them through `useSectionPages`. */
export function readSectionPages(): SectionPages {
  return snapshot.pages;
}

/** The answer of a «next page» request, so the page can show the failed-read toast. */
export type SectionMoreOutcome =
  | { status: "ignored" }
  | { status: "ok" }
  | { status: "failed"; kind: "network" | "generic" };

const EMPTY_PAGES: SectionPages = {
  friends: null,
  following: null,
  followers: null,
  requests: null,
};

let owner: string | null = null;
let snapshot: SectionSnapshot = { pages: EMPTY_PAGES, expired: false };
const listeners = new Set<() => void>();
/** One read per list at a time: a first page and a next page never overlap. */
const reads = new Map<SectionListKey | "requests", object>();
/** The last first-page read of each list, so a quiet re-read keeps its distance. */
const lastReadAt = new Map<SectionListKey | "requests", number>();
/** The screen reading the section, told once when the session has ended. */
let expiryListener: (() => void) | null = null;

function emit(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return function unsubscribe() {
    listeners.delete(listener);
  };
}

function getSnapshot(): SectionSnapshot {
  return snapshot;
}

function replaceSnapshot(next: SectionSnapshot): void {
  snapshot = next;
  emit();
}

function setList(key: SectionListKey, value: SectionListState | null): void {
  const pages = { ...snapshot.pages };
  pages[key] = value;
  replaceSnapshot({ pages, expired: snapshot.expired });
}

function setRequests(value: SectionRequestsState | null): void {
  replaceSnapshot({
    pages: { ...snapshot.pages, requests: value },
    expired: snapshot.expired,
  });
}

function notifyExpired(): void {
  if (snapshot.expired) return;
  replaceSnapshot({ pages: snapshot.pages, expired: true });
  expiryListener?.();
}

function isExpired(result: { ok: false }): boolean {
  return "code" in result && result.code === "UNAUTHENTICATED";
}

function failedKind(result: { ok: false }): "network" | "generic" {
  return "network" in result ? "network" : "generic";
}

function readyPage(page: { items: CircleCard[]; total: number; nextCursor: string | null }) {
  return {
    status: "ready" as const,
    items: page.items,
    total: page.total,
    nextCursor: page.nextCursor,
    loadingMore: false,
  };
}

/** The ready answer of «Запросы»: both halves, their cursors and the incoming count. */
function readyInvites(invites: CircleInvitesData): SectionRequestsState {
  return {
    status: "ready",
    incoming: invites.incoming.items,
    outgoing: invites.outgoing.items,
    incomingCount: invites.incomingCount,
    incomingCursor: invites.incoming.nextCursor,
    outgoingCursor: invites.outgoing.nextCursor,
    loadingMore: false,
  };
}

function isCurrentOwner(sessionOwner: string): boolean {
  return owner === sessionOwner;
}

/** `GET /me/friends?q=` without a query: the same first page the friends list shows. */
function readPage(key: SectionListKey, sessionOwner: string, quiet: boolean): void {
  if (reads.has(key)) return;
  const token = {};
  reads.set(key, token);
  lastReadAt.set(key, Date.now());
  // A quiet re-read after an action keeps the rows on screen until the answer;
  // a retry of a failed list shows the skeletons again.
  if (!quiet || snapshot.pages[key] === null) setList(key, { status: "loading" });

  void (async function loadFirstPage() {
    const result =
      key === "friends"
        ? await fetchFriends("")
        : key === "following"
          ? await fetchSubscriptions()
          : await fetchSubscribers();
    if (reads.get(key) !== token) return;
    reads.delete(key);
    if (!isCurrentOwner(sessionOwner)) return;

    if (result.ok) {
      setList(key, readyPage(result.page));
      return;
    }
    // A quiet re-read keeps the stored rows on screen: a failed background read
    // is not a reason to replace them with an error and lose the reader's place.
    if (!quiet || snapshot.pages[key] === null) {
      setList(key, { status: "error", kind: failedKind(result) });
    }
    if (isExpired(result)) notifyExpired();
  })();
}

/**
 * `GET /me/invites` without cursors: both halves and the incoming count. The page
 * «Запросы» shows these rows, and the section row counts the incoming ones from
 * the same answer (CLE-153/П5.5).
 */
function readRequests(sessionOwner: string, quiet: boolean): void {
  if (reads.has("requests")) return;
  const token = {};
  reads.set("requests", token);
  lastReadAt.set("requests", Date.now());
  // A quiet re-read keeps the stored rows until the answer, like a list.
  if (!quiet || snapshot.pages.requests === null) setRequests({ status: "loading" });

  void (async function loadFirstInvitesPage() {
    const result = await fetchInvites();
    if (reads.get("requests") !== token) return;
    reads.delete("requests");
    if (!isCurrentOwner(sessionOwner)) return;

    if (result.ok) {
      setRequests(readyInvites(result.invites));
      return;
    }
    if (!quiet || snapshot.pages.requests === null) {
      setRequests({ status: "error", kind: failedKind(result) });
    }
    if (isExpired(result)) notifyExpired();
  })();
}

/**
 * Starts the reads the section still misses for this reader. A different account
 * starts from an empty store, so one reader never sees another one's circle.
 */
export function ensureSectionPages(nick: string): void {
  // A different account, or a session that had already ended, starts from an
  // empty store: one reader never sees another session's circle.
  if (owner !== nick || snapshot.expired) {
    owner = nick;
    snapshot = { pages: EMPTY_PAGES, expired: false };
    reads.clear();
    lastReadAt.clear();
    emit();
  }
  if (snapshot.pages.friends === null) readPage("friends", nick, false);
  if (snapshot.pages.following === null) readPage("following", nick, false);
  if (snapshot.pages.followers === null) readPage("followers", nick, false);
  if (snapshot.pages.requests === null) readRequests(nick, false);
}

/**
 * CLE-153/П5.9: the quiet re-read of the first pages on entering the section runs
 * at most once in this window per list. Moving between pages of the section is
 * free; coming back after the window reads each list once. Actions, a cold load
 * and «Повторить» do not wait for it.
 */
export const SECTION_REVALIDATE_MS = 30_000;

/** The list was read a moment ago: a quiet re-read would only repeat it. */
function readRecently(key: SectionListKey | "requests"): boolean {
  const readAt = lastReadAt.get(key);
  return readAt !== undefined && Date.now() - readAt < SECTION_REVALIDATE_MS;
}

/**
 * CLE-153/П5.8, интервал — П5.9: entering a page of the section quietly reads
 * the first pages it already shows, but no more often than once in
 * `SECTION_REVALIDATE_MS` on a list: a walk between the pages of the section is
 * free, and a return after the window reads each list once. The saved rows and
 * counters stay on screen until the new answer — no skeleton, no empty list — and
 * a list whose read is still in flight is not asked twice. A page that has no
 * stored answer yet is left to `ensureSectionPages`, which shows the skeletons of
 * a cold load.
 */
export function revalidateSectionPages(): void {
  if (owner === null || snapshot.expired) return;
  for (const key of ["friends", "following", "followers"] as const) {
    if (snapshot.pages[key]?.status === "ready" && !readRecently(key)) {
      readPage(key, owner, true);
    }
  }
  if (snapshot.pages.requests?.status === "ready" && !readRecently("requests")) {
    readRequests(owner, true);
  }
}

/**
 * The sections' shared first pages for one mounted page. The list the page owns
 * comes from here too, so the counter and the rows never disagree. A read the
 * server rejected as `UNAUTHENTICATED` calls `onSessionExpired` once.
 */
export function useSectionPages(
  nick: string,
  onSessionExpired: () => void,
): SectionSnapshot {
  const current = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const expire = useRef(onSessionExpired);

  useEffect(function rememberExpiryHandler() {
    expire.current = onSessionExpired;
  });

  useEffect(function answerExpiredSession() {
    const listener = function tellThePage() {
      expire.current();
    };
    expiryListener = listener;
    return function stopAnswering() {
      // The next page of the section may already own the answer.
      if (expiryListener === listener) expiryListener = null;
    };
  }, []);

  useEffect(
    function readMissingLists() {
      ensureSectionPages(nick);
    },
    [nick],
  );

  // Every focus of the page — the first entry, a return from another screen and
  // a return from the background — quietly refreshes the shown first pages, no
  // more often than once in `SECTION_REVALIDATE_MS` on a list (П5.9).
  useFocusEffect(
    useCallback(
      function refreshOnFocus() {
        ensureSectionPages(nick);
        revalidateSectionPages();
      },
      [nick],
    ),
  );

  return current;
}

/** A failed first page asks for another attempt; «Повторить» of the page. */
export function retrySectionList(key: SectionListKey): void {
  if (owner === null) return;
  readPage(key, owner, false);
}

/** A first page again after an action, keeping the rows until the new answer. */
export function reloadSectionList(key: SectionListKey): void {
  if (owner === null) return;
  readPage(key, owner, true);
}

/** A failed first page of «Запросы» asks for another attempt; «Повторить» of the page. */
export function retrySectionRequests(): void {
  if (owner === null) return;
  readRequests(owner, false);
}

/**
 * The next page of a list the page owns; the server owns the order and the
 * cursor. A failure keeps the loaded rows and answers so the page can report it.
 */
export async function loadMoreSectionList(key: SectionListKey): Promise<SectionMoreOutcome> {
  const sessionOwner = owner;
  const page = snapshot.pages[key];
  if (sessionOwner === null || page?.status !== "ready") return { status: "ignored" };
  if (page.nextCursor === null || page.loadingMore || reads.has(key)) {
    return { status: "ignored" };
  }

  const token = {};
  reads.set(key, token);
  const cursor = page.nextCursor;
  setList(key, { ...page, loadingMore: true });

  const result =
    key === "friends"
      ? await fetchFriends("", cursor)
      : key === "following"
        ? await fetchSubscriptions(cursor)
        : await fetchSubscribers(cursor);
  if (reads.get(key) !== token) return { status: "ignored" };
  reads.delete(key);
  if (!isCurrentOwner(sessionOwner)) return { status: "ignored" };

  const current = snapshot.pages[key];
  if (result.ok) {
    if (current?.status === "ready") {
      setList(key, {
        ...current,
        items: appendCirclePage(current.items, result.page.items),
        total: result.page.total,
        nextCursor: result.page.nextCursor,
        loadingMore: false,
      });
    }
    return { status: "ok" };
  }
  if (current?.status === "ready") setList(key, { ...current, loadingMore: false });
  if (isExpired(result)) {
    notifyExpired();
    return { status: "ignored" };
  }
  return { status: "failed", kind: failedKind(result) };
}

/**
 * The next pages of both halves of «Запросы»; the server owns the order and both
 * cursors. A failure keeps the loaded rows and answers so the page can report it.
 */
export async function loadMoreSectionRequests(): Promise<SectionMoreOutcome> {
  const sessionOwner = owner;
  const page = snapshot.pages.requests;
  if (sessionOwner === null || page?.status !== "ready") return { status: "ignored" };
  if (
    (page.incomingCursor === null && page.outgoingCursor === null) ||
    page.loadingMore ||
    reads.has("requests")
  ) {
    return { status: "ignored" };
  }

  const token = {};
  reads.set("requests", token);
  const incomingCursor = page.incomingCursor ?? undefined;
  const outgoingCursor = page.outgoingCursor ?? undefined;
  setRequests({ ...page, loadingMore: true });

  const result = await fetchInvites(incomingCursor, outgoingCursor);
  if (reads.get("requests") !== token) return { status: "ignored" };
  reads.delete("requests");
  if (!isCurrentOwner(sessionOwner)) return { status: "ignored" };

  const current = snapshot.pages.requests;
  if (result.ok) {
    if (current?.status === "ready") {
      setRequests({
        ...current,
        incoming: appendCirclePage(current.incoming, result.invites.incoming.items),
        outgoing: appendCirclePage(current.outgoing, result.invites.outgoing.items),
        incomingCount: result.invites.incomingCount,
        incomingCursor: result.invites.incoming.nextCursor,
        outgoingCursor: result.invites.outgoing.nextCursor,
        loadingMore: false,
      });
    }
    return { status: "ok" };
  }
  if (current?.status === "ready") setRequests({ ...current, loadingMore: false });
  if (isExpired(result)) {
    notifyExpired();
    return { status: "ignored" };
  }
  return { status: "failed", kind: failedKind(result) };
}

/** Optimistic «Отписаться», «Убрать подписчика» and a block: the row is gone. */
export function takeSectionRow(key: SectionListKey, nick: string): void {
  const page = snapshot.pages[key];
  if (page?.status !== "ready") return;
  setList(key, {
    ...page,
    items: page.items.filter(function otherPerson(item) {
      return item.nick !== nick;
    }),
    total: Math.max(0, page.total - 1),
  });
}

/** A subscription in the other direction: the row stays, its chip changes. */
export function patchSectionRow(
  key: SectionListKey,
  nick: string,
  patch: Partial<CircleCard>,
): void {
  const page = snapshot.pages[key];
  if (page?.status !== "ready") return;
  setList(key, {
    ...page,
    items: page.items.map(function patchPerson(item) {
      return item.nick === nick ? { ...item, ...patch } : item;
    }),
  });
}

/**
 * An accepted invite joins «Друзья»: the first page gets the row and its total
 * grows by one, so «Друзья (N)» follows the answer without a second read of the
 * list just for the count (CLE-153/П5.8).
 */
export function addSectionFriend(card: CircleCard): void {
  const page = snapshot.pages.friends;
  if (page?.status !== "ready") return;
  const friend = { ...card, relationship: "FRIENDS" as const };
  const alreadyFriend = page.items.some(function samePerson(item) {
    return item.nick === card.nick;
  });
  if (alreadyFriend) {
    patchSectionRow("friends", card.nick, { relationship: "FRIENDS" });
    return;
  }
  setList("friends", { ...page, items: [friend, ...page.items], total: page.total + 1 });
}

/** A failed action puts back the list it started from. */
export function restoreSectionList(key: SectionListKey, page: SectionListState | null): void {
  setList(key, page);
}

/**
 * An answered or cancelled invite: the row leaves both halves at once, and the
 * incoming count goes down only for an incoming one. The count is what the section
 * row and the badge show, so it follows the row, not a second read.
 */
export function takeSectionRequest(nick: string): void {
  const page = snapshot.pages.requests;
  if (page?.status !== "ready") return;
  const incoming = page.incoming.filter(function otherPerson(item) {
    return item.nick !== nick;
  });
  setRequests({
    ...page,
    incoming,
    outgoing: page.outgoing.filter(function otherPerson(item) {
      return item.nick !== nick;
    }),
    incomingCount: Math.max(0, page.incomingCount - (page.incoming.length - incoming.length)),
  });
}

/** A subscription of a pending invite: the row and its «Ожидает ответа» chip stay. */
export function patchSectionRequest(nick: string, patch: Partial<CircleCard>): void {
  const page = snapshot.pages.requests;
  if (page?.status !== "ready") return;
  setRequests({
    ...page,
    incoming: page.incoming.map(function patchPerson(item) {
      return item.nick === nick ? { ...item, ...patch } : item;
    }),
    outgoing: page.outgoing.map(function patchPerson(item) {
      return item.nick === nick ? { ...item, ...patch } : item;
    }),
  });
}

/** A failed request action puts back the answer it started from. */
export function restoreSectionRequests(page: SectionRequestsState | null): void {
  setRequests(page);
}

/**
 * Story 4.5: a block cuts the friendship, both subscriptions, the pending invites
 * and the request rows of the pair, so the person leaves every list at once. The
 * rows are dropped here, from the one answer the page and the counter share, so
 * the count stays in step without a second read.
 */
export function removeSectionPerson(nick: string): void {
  takeSectionRow("friends", nick);
  takeSectionRow("following", nick);
  takeSectionRow("followers", nick);
  takeSectionRequest(nick);
}

/**
 * Drops every first page. A different account (and every test) must not see the
 * previous reader's lists; the pages read them again on their next mount.
 */
export function resetSectionPages(): void {
  owner = null;
  snapshot = { pages: EMPTY_PAGES, expired: false };
  reads.clear();
  lastReadAt.clear();
  expiryListener = null;
  emit();
}
