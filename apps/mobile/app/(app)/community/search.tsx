import {
  USER_SEARCH_QUERY_MAX,
  type ProfileInviteCooldown,
  type ProfileRelationship,
  type UserSearchCard,
} from "@gift-list/contracts";
import {
  Button,
  Column,
  EmptyState,
  Heading,
  PageContainer,
  PageScroll,
  SafeArea,
  Screen,
  SearchField,
  Text,
  View,
  XStack,
  YStack,
  restoreFocus,
  type FocusTarget,
  type OverflowMenuItem,
} from "@gift-list/ui";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl";
import type { ClientResult } from "@/api/client";
import { cancelFriendInvite, removeFriend } from "@/api/circle";
import { searchUsers } from "@/api/search";
import {
  PersonItem,
  RetryView,
  SkeletonList,
} from "@/community/circle-list-views";
import { CommunityNav } from "@/community/community-nav";
import {
  removeSectionPerson,
  useSectionPages,
} from "@/community/section-pages";
import type { CommunityCounts } from "@/community/sections";
import { focusNeighbour } from "@/friends/circle-list";
import { findContactsRoute } from "@/friends/find-contacts-route";
import { requestBlock } from "@/profile/block-action";
import { BlockConfirm } from "@/profile/block-confirm";
import {
  optimisticRelation,
  requestRelationshipAction,
  type RelationshipAction,
} from "@/profile/relationship-action";
import {
  requestSubscriptionAction,
  type SubscriptionAction,
} from "@/profile/subscription-action";
import { prepareUserSearchQuery } from "@/search/search-query";
import { useAuth } from "@/session/auth-context";
import { mutationErrorMessage, signOutErrorMessage } from "@/session/form-issue";
import { paramValue } from "@/session/return-path";
import { NotificationBell } from "@/ui/notification-bell";
import { ConfirmDialog } from "@/ui/confirm-dialog";
import { SessionErrorScreen } from "@/ui/session-error-screen";
import { SessionLoadingScreen } from "@/ui/session-loading-screen";
import { SiteFooter } from "@/ui/site-footer";
import { ToastHost } from "@/ui/toast";
import { getBrandName } from "@/config/env";

/**
 * Story 3.5 / EXPERIENCE «Поиск»: before the first character there is no
 * request and no heading, an empty answer is an empty state and not an error,
 * and a failed read offers «Повторить». The answer is a list of people only:
 * wishes, email, id and `hideFromSearch` never reach the screen (NFR-3, AD-13).
 */
type SearchAnswer =
  | { status: "ready"; query: string; users: UserSearchCard[] }
  | { status: "error"; query: string; kind: "network" | "generic" };

/** One toast at a time: a failed sign-out and a failed row action reach it. */
type ToastState = { message: string; tone: "info" | "error" };

/** One constant for the whole screen; the documents name no other value. */
const SEARCH_DEBOUNCE_MS = 300;

/** A failed read or action: the transport, the envelope or a broken contract. */
type FailedRequest =
  | { ok: false; invalid: true }
  | Exclude<ClientResult<unknown>, { ok: true }>;

/** Story 4.5: a block confirm takes the person away and remembers the rows next to them. */
type BlockTarget = { card: UserSearchCard; rows: readonly UserSearchCard[] };

/**
 * The same card with one relation field replaced. The contract has no `null`
 * cooldown, so a closed window drops the key instead of writing `undefined`.
 */
function withRelation(
  card: UserSearchCard,
  relationship: ProfileRelationship,
  inviteCooldown: ProfileInviteCooldown | null,
): UserSearchCard {
  const next: UserSearchCard = { ...card, relationship };
  if (inviteCooldown === null) delete next.inviteCooldown;
  else next.inviteCooldown = inviteCooldown;
  return next;
}

/** The same card with the subscription switch replaced; `true` is «Отписаться». */
function withSubscription(card: UserSearchCard, subscribed: boolean): UserSearchCard {
  return { ...card, subscribed };
}

/**
 * Story 4.3.3 / CLE-72: the friends screen sends its zero-result text here as
 * `?q=`, so the field opens with it and the usual pause runs the search. The
 * router may hand the value over as one string or as a list, and the field's
 * own limit still applies: a longer value is cut like the field would cut it.
 */
function seedQuery(value: string | string[] | undefined): string {
  return (paramValue(value) ?? "").slice(0, USER_SEARCH_QUERY_MAX);
}

/**
 * `/community/search` (Story 3.5/4.8, UX-A13; the address is Story 6.9 /
 * CLE-152/П4.6): the session gate is the same as on settings. An anonymous
 * visitor leaves for login with a return here; the search itself starts only
 * after `/me` answers, so the screen never queries as a stranger. The old
 * `/search` address redirects here and keeps `?q=`.
 */
export default function SearchScreen() {
  const auth = useAuth();
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(function redirectAnonymous() {
    if (auth.state.status === "anonymous") {
      // The login screen owns the «Сессия закончилась» toast: it outlives this screen.
      router.replace({
        pathname: "/login",
        params: sessionExpired
          ? { next: "/community/search", reason: "session_expired" }
          : { next: "/community/search" },
      });
    }
  }, [auth.state.status, sessionExpired]);

  function handleSessionExpired(expired: boolean) {
    setSessionExpired(expired);
  }

  if (auth.state.status === "error") {
    return <SessionErrorScreen onRetry={auth.retry} />;
  }

  if (auth.state.status !== "ready") return <SessionLoadingScreen />;

  return <SearchScreenContent nick={auth.state.user.nick} onSessionExpired={handleSessionExpired} />;
}

SearchScreen.displayName = "SearchScreen";

function SearchScreenContent({
  nick,
  onSessionExpired,
}: {
  nick: string;
  onSessionExpired: (expired: boolean) => void;
}) {
  const app = useTranslations("app");
  const search = useTranslations("app.search");
  const community = useTranslations("app.community");
  const profile = useTranslations("app.profile");
  const friends = useTranslations("app.friends");
  const common = useTranslations("common");
  const brand = getBrandName();
  const auth = useAuth();

  // The route's `?q=` is the starting text (Story 4.3.3): a missing or empty
  // param leaves the field empty, exactly as before. A value that changes while
  // the screen stays open is applied once, so the same param never overwrites
  // what the person has already typed and the effects cannot ping-pong.
  const params = useLocalSearchParams<{ q?: string | string[] }>();
  const routeQuery = seedQuery(params.q);
  const [query, setQuery] = useState(routeQuery);
  const appliedRouteQuery = useRef(routeQuery);
  const [answer, setAnswer] = useState<SearchAnswer | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  // One action at a time across the list: a second row cannot start a request
  // while the first answer is still missing.
  const inFlight = useRef<string | null>(null);
  // Story 4.5: the block confirm and its busy state.
  const [blockTarget, setBlockTarget] = useState<BlockTarget | null>(null);
  const [blockBusy, setBlockBusy] = useState(false);
  // Story 4.4: «Удалить из друзей» on a friend that search returned.
  const [friendTarget, setFriendTarget] = useState<UserSearchCard | null>(null);
  const [friendBusy, setFriendBusy] = useState(false);
  // Focus: the ⋮ of each row, so an action can put focus back; the page title is
  // the last resort of «Куда уходит фокус».
  const menuNodes = useRef(new Map<string, FocusTarget | null>());
  const headingNode = useRef<FocusTarget | null>(null);
  // Only the newest answer may touch the list: a slow earlier request cannot
  // overwrite a newer one, and a cleared field cancels whatever was in flight.
  const latest = useRef(0);

  useEffect(function applyRouteQuery() {
    if (routeQuery === "" || routeQuery === appliedRouteQuery.current) return;
    appliedRouteQuery.current = routeQuery;
    setQuery(routeQuery);
  }, [routeQuery]);

  // Derived, not stored: an empty field (and a lone @) is «до ввода» with no
  // request, and a query without an answer yet is the loading state.
  const prepared = prepareUserSearchQuery(query);

  useEffect(function debounceQuery() {
    const id = ++latest.current;
    if (prepared === "") return;

    const timer = setTimeout(function requestAfterPause() {
      void load(prepared, id);
    }, SEARCH_DEBOUNCE_MS);

    return function cancelQuery() {
      clearTimeout(timer);
      latest.current += 1;
    };
    // The request helper reads the latest auth callbacks; the normalized query
    // is the only trigger, like the settings screen's form effects. Whitespace
    // around the same value is not a new search.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prepared]);

  async function load(value: string, id: number) {
    const result = await searchUsers(value);
    if (id !== latest.current) return;

    if (result.ok) {
      setAnswer({ status: "ready", query: value, users: result.users });
      setRetrying(false);
      return;
    }
    if ("network" in result) {
      setAnswer({ status: "error", query: value, kind: "network" });
      setRetrying(false);
      return;
    }
    if ("invalid" in result) {
      setAnswer({ status: "error", query: value, kind: "generic" });
      setRetrying(false);
      return;
    }
    if (result.code === "UNAUTHENTICATED") {
      // Same as the other `(app)` screens: clear the dead session and let the
      // guard open login with the reason and a return to the search.
      onSessionExpired(true);
      const signedOut = await auth.signOut();
      if (!signedOut.ok && id === latest.current) {
        onSessionExpired(false);
        setAnswer({ status: "error", query: value, kind: "network" in signedOut ? "network" : "generic" });
        setRetrying(false);
        setToast({ message: signOutErrorMessage(signedOut, app("form.network"), common), tone: "error" });
      }
      return;
    }
    setAnswer({ status: "error", query: value, kind: "generic" });
    setRetrying(false);
  }

  function changeQuery(value: string) {
    setQuery(value);
  }

  function retry() {
    if (prepared === "") return;
    const id = ++latest.current;
    setRetrying(true);
    void load(prepared, id);
  }

  /**
   * The stored session is dead: `signOut` clears the token and marks the app
   * anonymous, and the guard above opens login with the reason. A failed
   * sign-out leaves the screen mounted and reports its own toast.
   */
  async function expireSession(): Promise<boolean> {
    onSessionExpired(true);
    const signedOut = await auth.signOut();
    if (!signedOut.ok) {
      onSessionExpired(false);
      setToast({ message: signOutErrorMessage(signedOut, app("form.network"), common), tone: "error" });
    }
    return signedOut.ok;
  }

  // CLE-153/П5.4: the first pages of the section live in one place, so the
  // counters above the search come from the same answers as every other page and
  // no list is read twice for a count; the hook quietly refreshes them on entry.
  const { pages } = useSectionPages(nick, function expireOnUnauthenticated() {
    void expireSession();
  });

  /** A failed mutation: its catalog sentence, or the expired session it found. */
  async function reportFailure(result: FailedRequest) {
    if ("network" in result) {
      setToast({ message: profile("subscription.network"), tone: "error" });
      return;
    }
    if ("invalid" in result) {
      setToast({ message: common("errors.generic"), tone: "error" });
      return;
    }
    if (result.code === "UNAUTHENTICATED") {
      await expireSession();
      return;
    }
    setToast({ message: mutationErrorMessage(result, common), tone: "error" });
  }

  function startAction(card: UserSearchCard): boolean {
    if (inFlight.current !== null) return false;
    inFlight.current = card.nick;
    setToast(null);
    return true;
  }

  function finishAction(card: UserSearchCard) {
    if (inFlight.current !== card.nick) return;
    inFlight.current = null;
  }

  /** The row that stays puts focus back on its own ⋮; the opened menu just closed. */
  function focusSameRow(personNick: string) {
    setTimeout(function moveFocus() {
      restoreFocus(menuNodes.current.get(personNick) ?? headingNode.current);
    }, 0);
  }

  /** The neighbour's ⋮ gets focus after a row disappears, else the page title. */
  function focusAfterRemoval(rows: readonly UserSearchCard[], personNick: string) {
    const next = focusNeighbour(
      rows.map(function rowNick(item) {
        return item.nick;
      }),
      personNick,
    );
    setTimeout(function moveFocus() {
      restoreFocus(next === null ? headingNode.current : (menuNodes.current.get(next) ?? headingNode.current));
    }, 0);
  }

  function registerMenuNode(personNick: string, node: FocusTarget | null) {
    menuNodes.current.set(personNick, node);
  }

  function readyRows(current: SearchAnswer | null): UserSearchCard[] {
    return current !== null && current.status === "ready" ? current.users : [];
  }

  /**
   * Replaces one card of the newest answer. A card that left the list (the
   * query moved on) simply keeps the list as it is: an answer never resurrects
   * a person the current search no longer returns.
   */
  function updateCard(personNick: string, apply: (card: UserSearchCard) => UserSearchCard) {
    setAnswer(function applyToCard(current) {
      if (current === null || current.status !== "ready") return current;
      if (!current.users.some((card) => card.nick === personNick)) return current;
      return {
        ...current,
        users: current.users.map((card) => (card.nick === personNick ? apply(card) : card)),
      };
    });
  }

  /**
   * Story 4.1.3 / 4.2.3 / CLE-89: the profile's relation automaton on one search
   * row. The optimistic chip is rolled back on every failure; the invite answer
   * carries no profile, so the card is updated in place and no `/u/:nick` read
   * or wish read follows (NFR-3). A `INVITE_COOLDOWN` shows the server's hours
   * on the card when it named them.
   */
  async function relationshipAction(user: UserSearchCard, kind: RelationshipAction) {
    if (!startAction(user)) return;
    const requestedNick = user.nick;
    const previous = {
      relationship: user.relationship,
      inviteCooldown: user.inviteCooldown ?? null,
    };

    const optimistic = optimisticRelation(kind);
    updateCard(requestedNick, function applyOptimistic(card) {
      return withRelation(card, optimistic.relationship, optimistic.inviteCooldown);
    });

    const result = await requestRelationshipAction(kind, requestedNick, {
      relationship: profile,
      common,
    }).finally(function release() {
      finishAction(user);
    });

    if (result.status === "friends") {
      updateCard(requestedNick, function applyFriendship(card) {
        return withRelation(card, "FRIENDS", null);
      });
      setToast({
        message: profile("relationship.toast.friends", { name: user.displayName }),
        tone: "info",
      });
      focusSameRow(requestedNick);
      return;
    }
    if (result.status === "pending") {
      updateCard(requestedNick, function applyPending(card) {
        return withRelation(card, "OUTGOING_PENDING", null);
      });
      setToast({ message: profile("relationship.toast.invited"), tone: "info" });
      focusSameRow(requestedNick);
      return;
    }
    if (result.status === "rejected") {
      // The rejection window is written in the same transaction (AD-10 step 3);
      // a search row keeps the estimate because no profile read follows.
      updateCard(requestedNick, function applyRejection(card) {
        return withRelation(card, "NONE", result.inviteCooldown);
      });
      focusSameRow(requestedNick);
      return;
    }

    function rollback(card: UserSearchCard): UserSearchCard {
      return withRelation(card, previous.relationship, previous.inviteCooldown);
    }

    if (result.status === "cooldown") {
      if (result.inviteCooldown !== null) {
        const cooldown = result.inviteCooldown;
        updateCard(requestedNick, function applyCooldown(card) {
          return withRelation(card, "NONE", cooldown);
        });
      } else {
        updateCard(requestedNick, rollback);
      }
      setToast({ message: result.message, tone: "error" });
      focusSameRow(requestedNick);
      return;
    }
    updateCard(requestedNick, rollback);
    focusSameRow(requestedNick);

    if (result.status === "expired") {
      await expireSession();
      return;
    }
    if (result.status === "missing") {
      setToast({ message: common("errors.code.NOT_FOUND"), tone: "error" });
      return;
    }
    setToast({ message: result.message, tone: "error" });
  }

  /**
   * Story 4.2.2: the sender withdraws the invite from the row's menu. The row
   * stays and returns to «нет связи»; a failure puts the previous relation back.
   */
  async function cancelInvite(user: UserSearchCard) {
    if (!startAction(user)) return;
    const requestedNick = user.nick;
    const previous = {
      relationship: user.relationship,
      inviteCooldown: user.inviteCooldown ?? null,
    };
    updateCard(requestedNick, function applyOptimistic(card) {
      return withRelation(card, "NONE", null);
    });

    const result = await cancelFriendInvite(requestedNick).finally(function release() {
      finishAction(user);
    });

    if (result.ok) {
      // `CANCELLED` and the idempotent `ALREADY_CANCELLED` are both successes.
      setToast({ message: friends("toast.inviteCancelled"), tone: "info" });
      focusSameRow(requestedNick);
      return;
    }
    updateCard(requestedNick, function rollback(card) {
      return withRelation(card, previous.relationship, previous.inviteCooldown);
    });
    focusSameRow(requestedNick);
    await reportFailure(result);
  }

  /**
   * Story 4.6 (FR-46, AD-19): one subscription press on a search row, the same
   * switch the profile shows. The optimistic flag is the requested state and
   * every failure rolls it back. No profile and no wishlist is read after the
   * answer: a subscription opens only `PUBLIC`, which the server has already
   * filtered (NFR-3).
   */
  async function subscriptionAction(user: UserSearchCard, kind: SubscriptionAction) {
    if (!startAction(user)) return;
    const requestedNick = user.nick;
    const previous = user.subscribed ?? false;
    const desired = kind === "subscribe";
    if (previous === desired) {
      finishAction(user);
      return;
    }

    updateCard(requestedNick, function applyOptimisticSubscription(card) {
      return withSubscription(card, desired);
    });

    const result = await requestSubscriptionAction(kind, requestedNick, { profile, common }).finally(
      function release() {
        finishAction(user);
      },
    );

    if (result.status === "subscribed" || result.status === "unsubscribed") {
      const subscribed = result.status === "subscribed";
      updateCard(requestedNick, function applySubscriptionAnswer(card) {
        return withSubscription(card, subscribed);
      });
      setToast({
        message: profile(
          result.status === "subscribed"
            ? "subscription.toast.subscribed"
            : "subscription.toast.unsubscribed",
        ),
        tone: "info",
      });
      focusSameRow(requestedNick);
      return;
    }

    updateCard(requestedNick, function rollbackSubscription(card) {
      return withSubscription(card, previous);
    });
    focusSameRow(requestedNick);

    if (result.status === "expired") {
      await expireSession();
      return;
    }
    if (result.status === "missing") {
      setToast({ message: common("errors.code.NOT_FOUND"), tone: "error" });
      return;
    }
    setToast({ message: result.message, tone: "error" });
  }

  function askRemoveFriend(user: UserSearchCard) {
    setToast(null);
    setFriendTarget(user);
  }

  /**
   * Story 4.4: either side removes the friendship; the confirm has said so. The
   * person stays in the search answer with no relation left, as after a block
   * they would disappear (AD-7).
   */
  async function removeFriendAction(user: UserSearchCard) {
    if (!startAction(user)) return;
    const requestedNick = user.nick;
    const previous = {
      relationship: user.relationship,
      inviteCooldown: user.inviteCooldown ?? null,
    };
    updateCard(requestedNick, function applyOptimistic(card) {
      return withRelation(card, "NONE", null);
    });

    const result = await removeFriend(requestedNick).finally(function release() {
      finishAction(user);
    });

    if (result.ok) {
      // `REMOVED` and the idempotent `ALREADY_REMOVED` are both successes.
      setFriendTarget(null);
      setToast({
        message: friends("toast.friendRemoved", { name: user.displayName }),
        tone: "info",
      });
      focusSameRow(requestedNick);
      return;
    }
    updateCard(requestedNick, function rollback(card) {
      return withRelation(card, previous.relationship, previous.inviteCooldown);
    });
    setFriendTarget(null);
    focusSameRow(requestedNick);
    await reportFailure(result);
  }

  function askBlock(user: UserSearchCard, rows: readonly UserSearchCard[]) {
    setToast(null);
    setBlockTarget({ card: user, rows });
  }

  /**
   * Story 4.5 (FR-24): one block press on a search row. The row leaves the
   * answer at once — after the block the person is hidden from search in both
   * directions (AD-7) — and every failure puts the whole previous answer back.
   */
  async function blockAction(target: BlockTarget) {
    const { card } = target;
    if (!startAction(card)) return;
    const requestedNick = card.nick;
    const snapshot = answer;
    setAnswer(function dropRow(current) {
      if (current === null || current.status !== "ready") return current;
      return {
        ...current,
        users: current.users.filter((row) => row.nick !== requestedNick),
      };
    });

    const result = await requestBlock(requestedNick, { profile, common }).finally(function release() {
      finishAction(card);
    });

    if (result.status === "blocked") {
      // `BLOCKED` and the idempotent `ALREADY_BLOCKED` are both successes.
      // A block cuts the friendship, subscriptions and invites, so the person
      // leaves every list of the section at once.
      removeSectionPerson(requestedNick);
      setBlockTarget(null);
      setToast({ message: friends("toast.blocked", { name: card.displayName }), tone: "info" });
      focusAfterRemoval(target.rows, requestedNick);
      return;
    }

    setAnswer(snapshot);
    setBlockTarget(null);
    if (result.status === "expired") {
      await expireSession();
      return;
    }
    if (result.status === "missing") {
      setToast({ message: common("errors.code.NOT_FOUND"), tone: "error" });
      return;
    }
    setToast({ message: result.message, tone: "error" });
  }

  /** The ⋮ of a search row: one action per state of the relation, block last. */
  function searchItems(user: UserSearchCard): OverflowMenuItem[] {
    const items: OverflowMenuItem[] = [];
    if (user.relationship === "FRIENDS") {
      items.push({
        key: "remove-friend",
        label: friends("menu.removeFriend"),
        destructive: true,
        onPress: function askRemove() {
          askRemoveFriend(user);
        },
      });
    } else if (user.relationship === "INCOMING_PENDING") {
      items.push({
        key: "accept-invite",
        label: profile("relationship.acceptInvite"),
        onPress: function accept() {
          void relationshipAction(user, "accept");
        },
      });
      items.push({
        key: "reject-invite",
        label: profile("relationship.rejectInvite"),
        onPress: function reject() {
          void relationshipAction(user, "reject");
        },
      });
    } else if (user.relationship === "OUTGOING_PENDING") {
      items.push({
        key: "cancel-invite",
        label: friends("actions.cancel"),
        onPress: function cancel() {
          void cancelInvite(user);
        },
      });
    } else {
      // A live rejection window keeps the invite row in place, muted and with
      // its remaining hours: the menu never hides a reason (A-16).
      const cooldown = user.inviteCooldown ?? null;
      items.push({
        key: "invite",
        label: search("menu.invite"),
        disabled: cooldown !== null,
        ...(cooldown === null
          ? {}
          : { hint: profile("relationship.cooldown", { hours: cooldown.hours }) }),
        onPress: function invite() {
          void relationshipAction(user, "add");
        },
      });
    }

    // A friend already sees more than a subscriber (EXPERIENCE, Story 4.6).
    if (user.relationship !== "FRIENDS") {
      const subscribed = user.subscribed ?? false;
      items.push({
        key: subscribed ? "unsubscribe" : "subscribe",
        label: profile(subscribed ? "subscription.unsubscribe" : "subscription.subscribe"),
        onPress: function toggleSubscription() {
          void subscriptionAction(user, subscribed ? "unsubscribe" : "subscribe");
        },
      });
    }

    items.push({
      key: "block",
      label: friends("menu.block"),
      destructive: true,
      onPress: function block() {
        askBlock(user, readyRows(answer));
      },
    });
    return items;
  }

  /**
   * The one chip a search row shows: the live rejection, the outgoing invite
   * («Ожидает ответа», as tall as a button) or the friendship. An incoming
   * invite has no chip — its answer lives in the menu; the viewer's own card has
   * none either (`DESIGN.md` → PersonRow).
   */
  function rowChip(user: UserSearchCard, ownProfile: boolean): { label: string; size?: "control" } | undefined {
    if (ownProfile) return undefined;
    if (user.inviteCooldown?.rejected === true) {
      return { label: profile("relationship.chips.REJECTED") };
    }
    if (user.relationship === "OUTGOING_PENDING") {
      return { label: profile("relationship.chips.OUTGOING_PENDING"), size: "control" };
    }
    if (user.relationship === "FRIENDS") {
      return { label: profile("relationship.chips.FRIENDS") };
    }
    return undefined;
  }

  function openFindContacts() {
    router.push(findContactsRoute());
  }

  function dismissToast() {
    setToast(null);
  }

  // `null` until the first answer. An answer for another query belongs to the
  // previous text, so the current one is still loading.
  const current = answer?.query === prepared ? answer : null;
  const loading = prepared !== "" && (current === null || retrying);
  // A search may return the viewer's own card; the relation has no `SELF`
  // value, so the screen compares the nick with the session like the profile.
  const viewerNick = auth.state.status === "ready" ? auth.state.user.nick : null;
  // Story 6.5: the browser has its own «Найти знакомых» page; the phone keeps
  // the shortcut to this search, so the item would lead back here.
  const contactsHref = findContactsRoute();

  // П5.1/П5.4/П5.6: the counters of the section row come from the shared first
  // pages; this page has no count of its own. A list that has not answered yet
  // has no count, so the row never shows a guess as zero.
  const counts: CommunityCounts = {
    friends: pages.friends?.status === "ready" ? pages.friends.total : undefined,
    following: pages.following?.status === "ready" ? pages.following.total : undefined,
    followers: pages.followers?.status === "ready" ? pages.followers.total : undefined,
    requests: pages.requests?.status === "ready" ? pages.requests.incomingCount : undefined,
  };

  const pageTitle = community("pageTitle", { title: community("search"), brand });

  return (
    <Screen>
      {/* The shell decides the bottom edge: the bar holds it, or the frame does
          on an expanded screen without the bar (AD-30). */}
      <SafeArea>
        <Stack.Screen options={{ title: pageTitle }} />
        <PageScroll testID="search-page" keyboardShouldPersistTaps="handled">
          <PageContainer>
            {/* A list of people reads best at the content width; the gutter is
                the Tamagui media clause, so the browser turns it into CSS and
                the window width is never read in JS (W12.16). */}
            <Column
              size="content"
              flexGrow={1}
              paddingHorizontal="$page-gutter medium:$page-gutter-lg"
              paddingTop="$page-gutter"
              gap="$2"
            >
              <Text kind="display-sm" tone="primary" textAlign="center">
                {common("brandName", { brand })}
              </Text>
              {/*
                D-51: no visible page title over the sections. The `h1` stays for
                the screen reader only and keeps the focus target of «Куда уходит фокус».
              */}
              <View
                ref={headingNode as never}
                tabIndex={-1}
                alignSelf="flex-start"
                outlineWidth={0}
                position="absolute"
                width={1}
                height={1}
                overflow="hidden"
                opacity={0}
                pointerEvents="none"
              >
                <Heading level={1}>{community("search")}</Heading>
              </View>
              <XStack justifyContent="flex-end" alignItems="center">
                <NotificationBell />
              </XStack>
              <CommunityNav active="search" counts={counts} />
              <SearchField
                label={search("fieldPlaceholder")}
                placeholder={search("fieldPlaceholder")}
                value={query}
                onChangeText={changeQuery}
                clearLabel={search("clear")}
                testID="search-input"
                input={{
                  autoCapitalize: "none",
                  autoCorrect: false,
                  returnKeyType: "search",
                  maxLength: USER_SEARCH_QUERY_MAX,
                }}
              />
              {contactsHref === "/community/contacts" ? (
                <XStack alignSelf="flex-start">
                  <Button
                    label={friends("findContacts")}
                    variant="ghost"
                    onPress={openFindContacts}
                    testID="search-find-contacts"
                  />
                </XStack>
              ) : null}
              <YStack
                testID="search-content"
                flexGrow={1}
                paddingTop="$2"
                paddingBottom="$section-gap"
                gap="$grid-gap"
              >
                {prepared === "" ? (
                  <Text tone="muted" textAlign="center" paddingVertical="$section-gap">
                    {search("beforeInput")}
                  </Text>
                ) : loading ? (
                  <SkeletonList testID="search-loading" label={search("loading")} />
                ) : current?.status === "error" ? (
                  <RetryView
                    text={
                      current.kind === "network" ? search("loadError") : search("loadErrorGeneric")
                    }
                    onPress={retry}
                  />
                ) : current !== null && current.status === "ready" && current.users.length === 0 ? (
                  <EmptyState title={search("emptyTitle")} body={search("emptyBody")} />
                ) : current !== null && current.status === "ready" && current.users.length > 0 ? (
                  <YStack role="list">
                    {current.users.map(function renderPerson(user, index) {
                      const ownProfile =
                        viewerNick !== null &&
                        user.nick.toLowerCase() === viewerNick.toLowerCase();
                      const chip = rowChip(user, ownProfile);
                      return (
                        <PersonItem
                          key={user.nick}
                          card={user}
                          chip={chip?.label}
                          chipSize={chip?.size}
                          menu={ownProfile ? undefined : searchItems(user)}
                          onMenuNode={registerMenuNode}
                          divider={index > 0}
                          testIDPrefix="search"
                        />
                      );
                    })}
                  </YStack>
                ) : null}
              </YStack>
              <SiteFooter />
            </Column>
          </PageContainer>
        </PageScroll>
        {toast ? (
          <ToastHost message={toast.message} tone={toast.tone} onDismiss={dismissToast} />
        ) : null}
        <ConfirmDialog
          variant="confirm"
          visible={friendTarget !== null}
          title={friends("removeFriend.title", { name: friendTarget?.displayName ?? "" })}
          body={friends("removeFriend.body")}
          confirmLabel={friends("removeFriend.confirm")}
          cancelLabel={friends("removeFriend.cancel")}
          busy={friendBusy}
          onConfirm={function confirmRemoveFriend() {
            if (friendTarget === null) return;
            setFriendBusy(true);
            void removeFriendAction(friendTarget).finally(function release() {
              setFriendBusy(false);
            });
          }}
          onCancel={function cancelRemoveFriend() {
            if (friendBusy) return;
            setFriendTarget(null);
          }}
          onClosed={function friendConfirmClosed() {
            setFriendBusy(false);
          }}
        />
        <BlockConfirm
          name={blockTarget?.card.displayName ?? null}
          busy={blockBusy}
          onConfirm={function confirmBlock() {
            if (blockTarget === null) return;
            setBlockBusy(true);
            void blockAction(blockTarget).finally(function release() {
              setBlockBusy(false);
            });
          }}
          onCancel={function cancelBlock() {
            if (blockBusy) return;
            setBlockTarget(null);
          }}
          onClosed={function blockClosed() {
            setBlockBusy(false);
          }}
        />
      </SafeArea>
    </Screen>
  );
}

SearchScreenContent.displayName = "SearchScreenContent";
