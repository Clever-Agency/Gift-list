import {
  isValidBirthDate,
  type GiftCard,
  type ProfileDetails,
  type ProfileInviteCooldown,
  type ProfileRelationship,
  type VisiblePersonalDate,
} from "@gift-list/contracts";
import {
  Button,
  Column,
  Heading,
  LoadingCards,
  PageContainer,
  PageScroll,
  RelationshipChip,
  SafeArea,
  Screen,
  spacing,
  Text,
  XStack,
  YStack,
  type OverflowMenuItem,
} from "@gift-list/ui";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "use-intl";
import { fetchProfile, type ProfileOwner } from "@/api/profile";
import { getBrandName } from "@/config/env";
import { copyMyInviteLink } from "@/invite/copy-link";
import { requestBlock } from "@/profile/block-action";
import { BlockConfirm } from "@/profile/block-confirm";
import {
  optimisticRelation,
  requestFriendRemoval,
  requestRelationshipAction,
  type RelationshipAction,
} from "@/profile/relationship-action";
import { profileRoute } from "@/profile/profile-route";
import { ProfileDatesBlock } from "@/profile/profile-dates-block";
import {
  requestSubscriptionAction,
  type SubscriptionAction,
} from "@/profile/subscription-action";
import { useAuth } from "@/session/auth-context";
import { signOutErrorMessage } from "@/session/form-issue";
import { paramValue } from "@/session/return-path";
import { CardGridList } from "@/ui/card-grid-list";
import { ClosedSection } from "@/ui/closed-section";
import { ConfirmDialog } from "@/ui/confirm-dialog";
import { EmptyState } from "@/ui/empty-state";
import { NotFoundScreen } from "@/ui/not-found-screen";
import { ProfileHeader } from "@/ui/profile-header";
import { PublicGiftCard } from "@/ui/public-gift-card";
import { SessionErrorScreen } from "@/ui/session-error-screen";
import { SessionLoadingScreen } from "@/ui/session-loading-screen";
import { SiteFooter } from "@/ui/site-footer";
import { ToastHost } from "@/ui/toast";
import { useCardGrid } from "@/ui/use-card-grid";
import { copyWishlistShareLink } from "@/wishlist/copy-link";
import { hasWishVisibleToEveryone } from "@/wishlist/share-availability";
import { OwnerWishlist, type OwnerWishlistToast } from "@/wishlist/owner-wishlist";

/**
 * A failed profile read offers the retry view; `not_found` is its own state, the
 * same closed answer for an unknown nick and a Block (AD-7). The server has
 * already filtered wishes by `VisibilityPolicy`, so this screen never applies a
 * visibility rule of its own.
 */
type ScreenState =
  | { status: "loading" }
  // The nick is kept with the answer: a reused route with another nick must not
  // show the previous profile while the new read is in flight.
  | {
      status: "ready";
      nick: string;
      gifts: GiftCard[];
      owner: ProfileOwner;
      /** The viewer's closed relation from 4.1.2, or `NONE` when absent. */
      relationship: ProfileRelationship;
      /**
       * AD-6: the owner's share token, present only in the owner's own answer.
       * `undefined` for a visitor, so the header never copies somebody else's link.
       */
      publicToken?: string;
      /**
       * Story 4.2.3: the profile-only live rejection window. `null` when the
       * server did not send the field, which means no cooldown is active.
       */
      inviteCooldown: ProfileInviteCooldown | null;
      /**
       * Story 4.6: the viewer's own directed subscription to this owner. A
       * `false` body without the field means there is no edge.
       */
      subscribed: boolean;
      /**
       * CLE-129/T8.4 (AD-7, AD-29): the profile fields the server allowed this
       * viewer. `null` is a hidden block — the screen renders nothing of it.
       */
      details: ProfileDetails | null;
      /**
       * CLE-141/Story 7.5 (AD-23): the dates the server allowed this viewer.
       * The server sends only visible rows; an empty list draws no block.
       */
      dates: VisiblePersonalDate[];
    }
  | { status: "missing"; nick: string | null; viewerId: string | null }
  | { status: "error"; kind: "network" | "generic" };

type ToastState = { message: string; tone: "info" | "error"; nick: string };

/**
 * П4.2: one row of the profile header menu before its handler is attached. The
 * screen builds the closed set as data during render, and the handler runs only on
 * a press — a ref read of the action path never happens while rendering.
 */
type ProfileMenuAction = {
  key: string;
  label: string;
  kind:
    | "edit"
    | "copy-link"
    | "copy-invite"
    | "add-friend"
    | "accept-invite"
    | "reject-invite"
    | "remove-friend"
    | "subscription"
    | "block";
  destructive?: boolean;
  disabled?: boolean;
  hint?: string;
};

/**
 * Story 3.4 / AD-13: the app screen behind `/u/:nick`. An anonymous visitor
 * goes to login with that validated path as `next`, so signing in comes back
 * here. A signed-in visitor reads through `GET /api/v1/u/:nick`, and only the
 * server decides which wishes this viewer may see.
 *
 * Story 4.1.3 adds the relation actions from the closed `relationship` field of
 * that same answer: one invite button for «нет связи», an accept button for an
 * incoming pending invite, and static chips for pending, friends and the
 * viewer's own profile. Nothing else is drawn.
 *
 * Story 4.2.3 adds the explicit accept/reject pair for an incoming invite and
 * the profile-only `inviteCooldown`: the rejector sees a disabled add button
 * and the remaining hours, the sender sees «Отклонено» and no new invite
 * button. A stale profile can still offer the add button after the server has
 * opened the window: that answer shows the catalogue hours and rereads the
 * profile, so the screen lands on the server's cooldown state. The screen never
 * filters wishes by visibility; the server decides.
 *
 * Story 4.6 adds the one-way subscription switch from the same profile answer:
 * «Подписаться» while `subscribed` is false and «Отписаться» once it is true.
 * The own profile and a friend show no switch; a subscription only opens
 * `PUBLIC`, which the server already filtered.
 *
 * Story 4.4 adds «Удалить из друзей» next to the «Друзья» chip with the same
 * confirm as the friends list. The optimistically former friend loses the
 * `FRIENDS` wishes at once; a success rereads the profile and leaves the route
 * open, because the person still exists and keeps their `PUBLIC` wishes.
 *
 * Story 4.5 adds «Заблокировать» next to the other buttons. The confirm names
 * the person, and a success leaves the route once its toast has been read: after
 * a block the profile is `not_found` for both sides (AD-7).
 *
 * CLE-129/T8.4 adds the header of the opened profile: the initials circle, the
 * name and the nick, then the optional `details` block (a birthday without a
 * year, gender, country and «Обо мне») that the server sends only to the owner
 * and to a friend of an owner who opened the switch. The screen draws only that
 * block and never restores a hidden field; the own profile reads the same and
 * carries one extra «Изменить» link to `/settings/personal`.
 *
 * П4.1 (D-71): `/u/:nick` is the shared wishlist screen. The own mode draws the
 * owner's list exactly as `/` did — the first «+» card, the ⋯ menu of every card,
 * «Получено (N)» and «Архив (N)» — through `OwnerWishlist`, which reads the owner
 * route and keeps every state of the list.
 *
 * П4.2 (D-71): the header is the identity row and one `⋮` menu, never a row of
 * buttons: the owner gets «Редактировать» and «Скопировать ссылку на вишлист»
 * (the second is disabled with the reason while no wish is open to everyone);
 * a visitor gets the relation and subscription actions of the closed
 * relationship. Chips «Это вы» and «Зовёт в друзья» are gone: the first is not a
 * relation, and the second belongs to the notifications. A relation chip stays
 * for the states the person cannot act on (friends, awaiting an answer,
 * declined), so the menu only carries what can be done.
 */
export default function ProfileScreen() {
  const t = useTranslations("app");
  const profile = useTranslations("app.profile");
  const friends = useTranslations("app.friends");
  const wishlist = useTranslations("app.wishlist");
  const myWishlist = useTranslations("app.myWishlist");
  const closedCopy = useTranslations("app.gift.closed");
  const invite = useTranslations("app.invite");
  const common = useTranslations("common");
  const brand = getBrandName();
  const auth = useAuth();
  // W12.20: the page gutter is the Tamagui media clause
  // `$page-gutter medium:$page-gutter-lg`, so the browser lays it out with a CSS
  // media query and the phone reads the same theme key.
  // D-84 п. 18: the web grid is a CSS grid (`CardGridList`) — the columns are a
  // media clause and a card fills its cell, so `cardWidth` is `"100%"` for the
  // skeleton and the wish cards alike, and nothing measures the section. The phone
  // keeps `cardGrid(windowWidth, insets)` numbers.
  // Destructured: React's `refs` lint rule treats an object that holds a ref callback
  // as a ref, and a member read of it during render is an error.
  const { cardWidth } = useCardGrid();
  const params = useLocalSearchParams<{ nick?: string }>();
  const route = profileRoute(paramValue(params.nick));
  const nick = route?.nick ?? null;
  const next = route?.next ?? null;
  const [state, setState] = useState<ScreenState>(
    nick === null ? { status: "missing", nick, viewerId: null } : { status: "loading" },
  );
  const [attempt, setAttempt] = useState(0);
  const [toast, setToast] = useState<ToastState | null>(null);
  // П4.1: the owner's list inside this screen draws its own notices; the absolutely
  // positioned toast has to stay on the screen, not inside the page scroll, so it is
  // handed up here.
  const [ownerToast, setOwnerToast] = useState<OwnerWishlistToast | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [pendingNick, setPendingNick] = useState<string | null>(null);
  const [subscriptionNick, setSubscriptionNick] = useState<string | null>(null);
  const requestSeq = useRef(0);
  const inviteInFlight = useRef<string | null>(null);
  const subscriptionInFlight = useRef<string | null>(null);
  const removalInFlight = useRef<string | null>(null);
  const subscriptionSeq = useRef(0);
  const nickRef = useRef(nick);
  const completedRead = useRef<{ ownerId: string; nick: string; attempt: number } | null>(null);
  // Story 4.4: the confirm of «Удалить из друзей» and its in-flight state.
  const [friendConfirmOpen, setFriendConfirmOpen] = useState(false);
  const [friendConfirmBusy, setFriendConfirmBusy] = useState(false);
  // Story 4.5: the confirm of «Заблокировать»; a success leaves this route.
  const [blockConfirmOpen, setBlockConfirmOpen] = useState(false);
  const [blockConfirmBusy, setBlockConfirmBusy] = useState(false);
  const blockInFlight = useRef<string | null>(null);
  const [leaveAfterBlock, setLeaveAfterBlock] = useState(false);
  // Story 5.3: «Уже подарено» is closed until the visitor opens it.
  const [closedExpanded, setClosedExpanded] = useState(false);

  const ownerId = auth.state.status === "ready" ? auth.state.user.id : null;
  const showingCurrentProfile = state.status === "ready" && state.nick === nick;
  // Read one coherent profile after its access-changing actions settle.
  const profileReadPaused =
    (nick !== null && (pendingNick === nick || subscriptionNick === nick)) ||
    (showingCurrentProfile && (friendConfirmBusy || blockConfirmBusy || leaveAfterBlock)) ||
    (state.status === "missing" && state.nick === nick && state.viewerId === ownerId);

  useEffect(function redirectAnonymous() {
    if (auth.state.status === "anonymous" && next !== null) {
      // The login screen owns the «Сессия закончилась» toast: it outlives this screen.
      router.replace({
        pathname: "/login",
        params: sessionExpired ? { next, reason: "session_expired" } : { next },
      });
    }
  }, [auth.state.status, next, sessionExpired]);

  /**
   * The stored session is dead: `signOut` clears the token and marks the app
   * anonymous, and the guard above opens login with the same safe `next`.
   */
  async function expireSession() {
    setSessionExpired(true);
    const signedOut = await auth.signOut();
    if (!signedOut.ok) setSessionExpired(false);
    return signedOut;
  }

  /**
   * A reused route with another nick is a different person: the current nick
   * moves to a ref (for late answers) and the request sequence is invalidated.
   * The optimistic `pendingNick` and the toast are keyed to a nick, so they
   * simply stop matching the new route instead of being reset by an effect.
   */
  useEffect(function rememberRouteNick() {
    nickRef.current = nick;
    completedRead.current = null;
    requestSeq.current += 1;
    // A subscription answer belongs to the nick it was asked for; the new route
    // must never receive it as its own state.
    subscriptionSeq.current += 1;
  }, [nick]);

  useEffect(function loadProfile() {
    if (ownerId === null || nick === null || profileReadPaused) return;
    const previousRead = completedRead.current;
    if (
      previousRead?.ownerId === ownerId &&
      previousRead.nick === nick &&
      previousRead.attempt === attempt
    ) {
      return;
    }
    const read = { ownerId, nick, attempt };
    const currentNick = nick;
    let cancelled = false;

    async function requestProfile() {
      const result = await fetchProfile(currentNick);
      if (cancelled) return;
      completedRead.current = read;
      if (result.ok) {
        setState(
          result.access === "not_found"
            ? { status: "missing", nick: currentNick, viewerId: ownerId }
            : {
                status: "ready",
                nick: currentNick,
                gifts: result.gifts,
                owner: result.owner,
                relationship: result.relationship,
                ...(result.publicToken === undefined
                  ? {}
                  : { publicToken: result.publicToken }),
                inviteCooldown: result.inviteCooldown ?? null,
                subscribed: result.subscribed ?? false,
                details: result.details ?? null,
                dates: result.dates ?? [],
              },
        );
        return;
      }
      if ("code" in result && result.code === "UNAUTHENTICATED") {
        const signedOut = await expireSession();
        // A failed sign-out leaves the screen mounted: show the retry view, not a skeleton.
        if (!signedOut.ok && !cancelled) {
          setState({ status: "error", kind: "network" in signedOut ? "network" : "generic" });
          setToast({ message: signOutErrorMessage(signedOut, t("form.network"), common), tone: "error", nick: currentNick });
        }
        return;
      }
      const network = "network" in result;
      setState({ status: "error", kind: network ? "network" : "generic" });
      setToast({
        message: network
          ? t("form.network")
          : "invalid" in result
            ? common("errors.generic")
            : common(`errors.code.${result.code}`),
        tone: "error",
        nick: currentNick,
      });
    }

    void requestProfile();
    return function stopLoad() {
      cancelled = true;
    };
    // `auth` is only read on the expired-session branch; re-running the fetch on
    // every auth context update would refetch the profile for no reason.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId, nick, attempt, profileReadPaused]);

  if (nick === null) {
    return <NotFoundScreen />;
  }

  if (auth.state.status === "error") {
    // A failed session read is not a sign-out: offer a retry instead of opening
    // login. A real UNAUTHENTICATED still reaches the anonymous redirect below.
    return <SessionErrorScreen onRetry={auth.retry} />;
  }

  if (auth.state.status !== "ready") return <SessionLoadingScreen />;

  // A reused route with a new nick reads as loading until its own answer lands.
  const view: ScreenState =
    ((state.status === "ready" || state.status === "missing") && state.nick !== nick) ||
    (state.status === "missing" && state.viewerId !== ownerId)
      ? { status: "loading" }
      : state;
  const viewer = auth.state.user;
  // Story 5.3: the profile reads the same one list; the viewer's closed wishes are
  // shown in «Уже подарено» without actions. П4.1: the owner's closed cards keep the
  // undo window and the ⋯ menu — `OwnerWishlist` owns them, exactly as `/` did.
  const allGifts = view.status === "ready" ? view.gifts : [];
  const activeGifts = allGifts.filter(function notClosed(gift) {
    return gift.status !== "CLOSED";
  });
  const closedGifts = allGifts.filter(function onlyClosed(gift) {
    return gift.status === "CLOSED" && gift.archivedAt === null;
  });

  function retry() {
    setToast(null);
    setState({ status: "loading" });
    setAttempt((value) => value + 1);
  }

  function dismissToast() {
    setToast(null);
    // Story 4.5: a block notice cannot outlive this route — the app has no
    // global toast host — so the leaving waits for the toast instead of
    // dropping it. Any other toast just closes.
    if (!leaveAfterBlock) return;
    setLeaveAfterBlock(false);
    if (router.canGoBack()) router.back();
    else router.replace("/community/friends");
  }

  const ownProfile =
    view.status === "ready" &&
    view.owner.nick.toLowerCase() === viewer.nick.toLowerCase();
  // AD-6 / Story 2.4: the share link is worth offering only when the owner's own
  // answer carries the token and the list has a wish open to everyone. The rule
  // lives in `hasWishVisibleToEveryone`, the same one the public read applies.
  const canShare =
    view.status === "ready" &&
    view.publicToken !== undefined &&
    hasWishVisibleToEveryone(view.gifts);

  /**
   * П4.2 (D-71): «Редактировать» opens the personal data page — the one form of
   * name, nick, email and «О себе» (`/settings/personal`, П4.5). The `/profile`
   * redirect of П4.6 keeps the old address working for bookmarks.
   */
  function openPersonalSettings() {
    router.push("/settings/personal");
  }

  /** Story 2.4: one copy press, one toast; a refused write never claims success. */
  async function copyWishlistLink() {
    if (view.status !== "ready") return;
    const result = await copyWishlistShareLink(view.publicToken ?? null);
    setToast({
      message: result === "copied" ? myWishlist("copyLinkDone") : myWishlist("copyLinkFailed"),
      tone: result === "copied" ? "info" : "error",
      nick: view.nick,
    });
  }

  /**
   * Story 4.7 (AD-21): the owner's invite link is `{origin}/i/{token}` and does
   * not depend on what the public list shows, so it stays available in an empty
   * or a private-only wishlist. П4.7 moved it here with the rest of the owner's
   * actions after the old whole-page list, which carried the button, was removed.
   * The token is read on the press, never on load.
   */
  async function copyInviteLink() {
    if (view.status !== "ready") return;
    const result = await copyMyInviteLink();
    setToast({
      message: result === "copied" ? invite("copyDone") : myWishlist("copyLinkFailed"),
      tone: result === "copied" ? "info" : "error",
      nick: view.nick,
    });
  }

  /**
   * П4.2 (D-71, D-81): one closed set of header actions for the profile. The
   * owner edits and shares; a visitor acts on the relation and the subscription
   * of this profile, and the block is always the last, destructive row. The
   * disabled «Добавить в друзья» of a live rejection window keeps its place and
   * carries the remaining hours as its reason, so nothing silently disappears.
   *
   * This builder is pure data: the handlers are attached when the menu is
   * rendered, so no action path touches its in-flight refs during render.
   */
  function profileMenuActions(): ProfileMenuAction[] {
    if (view.status !== "ready") return [];

    if (ownProfile) {
      return [
        { key: "edit", kind: "edit", label: profile("editAction") },
        {
          key: "copy-link",
          kind: "copy-link",
          label: myWishlist("copyLink"),
          disabled: !canShare,
          ...(canShare ? {} : { hint: myWishlist("copyLinkDisabledReason") }),
        },
        {
          key: "copy-invite",
          kind: "copy-invite",
          label: myWishlist("copyInviteLink"),
        },
      ];
    }

    const actions: ProfileMenuAction[] = [];
    if (view.relationship === "FRIENDS") {
      actions.push({
        key: "remove-friend",
        kind: "remove-friend",
        label: profile("relationship.removeFriend"),
        destructive: true,
      });
    } else if (view.relationship === "INCOMING_PENDING") {
      actions.push({
        key: "accept-invite",
        kind: "accept-invite",
        label: profile("relationship.acceptInvite"),
      });
      actions.push({
        key: "reject-invite",
        kind: "reject-invite",
        label: profile("relationship.rejectInvite"),
      });
    } else if (
      view.relationship === "NONE" &&
      view.inviteCooldown?.rejected !== true
    ) {
      // A rejected invite is not a second chance: the chip «Отклонено» is the
      // whole state until the sender starts a new one elsewhere. Any other live
      // window shows the disabled row with its hours (A-16).
      actions.push({
        key: "add-friend",
        kind: "add-friend",
        label: profile("relationship.addFriend"),
        disabled: view.inviteCooldown !== null,
        ...(view.inviteCooldown === null
          ? {}
          : {
              hint: profile("relationship.cooldown", {
                hours: view.inviteCooldown.hours,
              }),
            }),
      });
    }

    // A friend already sees more than a subscriber (EXPERIENCE, Story 4.6); the
    // own profile never asks a visitor's question.
    if (view.relationship !== "FRIENDS") {
      actions.push({
        key: "subscription",
        kind: "subscription",
        label: profile(
          view.subscribed ? "subscription.unsubscribe" : "subscription.subscribe",
        ),
      });
    }

    actions.push({
      key: "block",
      kind: "block",
      label: friends("menu.block"),
      destructive: true,
    });
    return actions;
  }

  /** Runs the chosen header row; only a press reaches this path. */
  function runProfileMenuAction(action: ProfileMenuAction) {
    switch (action.kind) {
      case "edit":
        openPersonalSettings();
        return;
      case "copy-link":
        void copyWishlistLink();
        return;
      case "copy-invite":
        void copyInviteLink();
        return;
      case "add-friend":
        void relationshipAction("add");
        return;
      case "accept-invite":
        void relationshipAction("accept");
        return;
      case "reject-invite":
        void relationshipAction("reject");
        return;
      case "remove-friend":
        askRemoveFriend();
        return;
      case "subscription":
        void subscriptionAction(
          view.status === "ready" && view.subscribed ? "unsubscribe" : "subscribe",
        );
        return;
      case "block":
        askBlock();
    }
  }

  const menuItems: OverflowMenuItem[] =
    view.status === "ready"
      ? profileMenuActions().map(function toMenuItem(action) {
          return {
            key: action.key,
            label: action.label,
            onPress: function runAction() {
              // The handler runs only on a press; the action path reads its
              // in-flight refs then, never while this row is rendered.
              // eslint-disable-next-line react-hooks/refs
              runProfileMenuAction(action);
            },
            ...(action.destructive === undefined
              ? {}
              : { destructive: action.destructive }),
            ...(action.disabled === undefined ? {} : { disabled: action.disabled }),
            ...(action.hint === undefined ? {} : { hint: action.hint }),
          };
        })
      : [];

  /**
   * Story 4.1.3 / 4.2.3: one action path for a first invite, an explicit
   * accept and an explicit reject. The optimistic relation is rolled back on
   * every failure, and an answer that belongs to a previous nick or an older
   * press is ignored.
   */
  async function relationshipAction(kind: RelationshipAction) {
    if (nick === null || inviteInFlight.current === nick) return;
    const requestedView = view;
    if (requestedView.status !== "ready") return;

    const requestedNick = nick;
    const previous = {
      relationship: requestedView.relationship,
      inviteCooldown: requestedView.inviteCooldown,
    };
    const seq = requestSeq.current + 1;
    requestSeq.current = seq;
    inviteInFlight.current = requestedNick;
    setPendingNick(requestedNick);
    setToast(null);

    const optimistic = optimisticRelation(kind);
    setState(function applyOptimistic(current) {
      return current.status === "ready" && current.nick === requestedNick
        ? {
            ...current,
            relationship: optimistic.relationship,
            inviteCooldown: optimistic.inviteCooldown,
          }
        : current;
    });

    // One shared answer for the profile and the search row: outcomes and error
    // codes are read in `requestRelationshipAction`, never in the screen.
    const result = await requestRelationshipAction(kind, requestedNick, {
      relationship: profile,
      common,
    });
    if (seq !== requestSeq.current || nickRef.current !== requestedNick) {
      // The route moved on: drop this answer and release only its own slot.
      if (inviteInFlight.current === requestedNick) inviteInFlight.current = null;
      setPendingNick(function clearStalePending(current) {
        return current === requestedNick ? null : current;
      });
      return;
    }
    if (inviteInFlight.current === requestedNick) inviteInFlight.current = null;
    setPendingNick(function clearPending(current) {
      return current === requestedNick ? null : current;
    });

    function stillThisProfile(current: ScreenState): boolean {
      return current.status === "ready" && current.nick === requestedNick;
    }

    if (result.status === "rejected") {
      setState(function applyRejection(current) {
        return stillThisProfile(current)
          ? { ...current, relationship: "NONE", inviteCooldown: result.inviteCooldown }
          : current;
      });
      // The cooldown hours come only from the server's profile answer.
      setAttempt((value) => value + 1);
      return;
    }

    if (result.status === "friends") {
      setState(function applyFriendship(current) {
        return stillThisProfile(current)
          ? { ...current, relationship: "FRIENDS", inviteCooldown: null }
          : current;
      });
      setToast({
        message: profile("relationship.toast.friends", {
          name: requestedView.owner.displayName,
        }),
        tone: "info",
        nick: requestedNick,
      });
      // FRIENDS wishes only appear when the server says the edge exists.
      setAttempt((value) => value + 1);
      return;
    }

    if (result.status === "pending") {
      setState(function applyPending(current) {
        return stillThisProfile(current)
          ? { ...current, relationship: "OUTGOING_PENDING", inviteCooldown: null }
          : current;
      });
      setToast({
        message: profile("relationship.toast.invited"),
        tone: "info",
        nick: requestedNick,
      });
      return;
    }

    setState(function rollback(current) {
      return stillThisProfile(current)
        ? {
            ...current,
            relationship: previous.relationship,
            inviteCooldown: previous.inviteCooldown,
          }
        : current;
    });

    if (result.status === "expired") {
      const signedOut = await expireSession();
      if (!signedOut.ok) {
        setToast({
          message: signOutErrorMessage(signedOut, profile("relationship.network"), common),
          tone: "error",
          nick: requestedNick,
        });
      }
      return;
    }
    if (result.status === "missing") {
      setState({ status: "missing", nick: requestedNick, viewerId: viewer.id });
      return;
    }
    if (result.status === "cooldown") {
      // The reason alone proves the window even when the hours are malformed;
      // the profile is reread so the rolled-back relationship and the stale
      // cooldown are replaced by the server's answer (hours and `rejected`).
      setToast({ message: result.message, tone: "error", nick: requestedNick });
      setAttempt((value) => value + 1);
      return;
    }
    setToast({ message: result.message, tone: "error", nick: requestedNick });
  }

  /**
   * Story 4.6: one subscription press. The optimistic flag is the requested
   * state; every failure rolls it back, and an answer that belongs to a
   * previous nick or an older press is ignored. The subscription has its own
   * in-flight slot and sequence, so it never cancels a friend action that is
   * still on the wire. A success rereads the profile so the server applies
   * the new visibility to the wishlist.
   */
  async function subscriptionAction(kind: SubscriptionAction) {
    if (nick === null || subscriptionInFlight.current === nick) return;
    const requestedView = view;
    if (requestedView.status !== "ready") return;

    const requestedNick = nick;
    const previous = requestedView.subscribed;
    const desired = kind === "subscribe";
    if (previous === desired) return;

    const seq = subscriptionSeq.current + 1;
    subscriptionSeq.current = seq;
    subscriptionInFlight.current = requestedNick;
    setSubscriptionNick(requestedNick);
    setToast(null);

    setState(function applyOptimisticSubscription(current) {
      return current.status === "ready" && current.nick === requestedNick
        ? { ...current, subscribed: desired }
        : current;
    });

    const result = await requestSubscriptionAction(kind, requestedNick, {
      profile,
      common,
    });
    if (seq !== subscriptionSeq.current || nickRef.current !== requestedNick) {
      // The route moved on: drop this answer and release only its own slot.
      if (subscriptionInFlight.current === requestedNick) subscriptionInFlight.current = null;
      setSubscriptionNick(function clearStaleSubscription(current) {
        return current === requestedNick ? null : current;
      });
      return;
    }
    if (subscriptionInFlight.current === requestedNick) subscriptionInFlight.current = null;
    setSubscriptionNick(function clearSubscription(current) {
      return current === requestedNick ? null : current;
    });

    function stillThisProfile(current: ScreenState): boolean {
      return current.status === "ready" && current.nick === requestedNick;
    }

    if (result.status === "subscribed" || result.status === "unsubscribed") {
      const subscribed = result.status === "subscribed";
      setState(function applySubscriptionAnswer(current) {
        return stillThisProfile(current) ? { ...current, subscribed } : current;
      });
      setToast({
        message: profile(
          result.status === "subscribed"
            ? "subscription.toast.subscribed"
            : "subscription.toast.unsubscribed",
        ),
        tone: "info",
        nick: requestedNick,
      });
      setAttempt((value) => value + 1);
      return;
    }

    setState(function rollbackSubscription(current) {
      return stillThisProfile(current) ? { ...current, subscribed: previous } : current;
    });

    if (result.status === "expired") {
      const signedOut = await expireSession();
      if (!signedOut.ok) {
        setToast({
          message: signOutErrorMessage(signedOut, profile("subscription.network"), common),
          tone: "error",
          nick: requestedNick,
        });
      }
      return;
    }
    if (result.status === "missing") {
      setState({ status: "missing", nick: requestedNick, viewerId: viewer.id });
      return;
    }
    setToast({ message: result.message, tone: "error", nick: requestedNick });
  }

  /**
   * Story 4.4: the confirm of «Удалить из друзей» on the profile. The optimistic
   * relation is `NONE`, so the «Друзья» chip becomes the actions of a former
   * friend, and the wishes only a friend sees leave at once (`EXPERIENCE.md` →
   * «Друзья»); the subscription edge is untouched. A success rereads the profile
   * so the wishlist and the relation come from the server, and every failure
   * rolls the optimistic state back. The route stays open in both cases.
   */
  async function removeFriendAction() {
    if (nick === null || removalInFlight.current === nick) return;
    const requestedView = view;
    if (requestedView.status !== "ready" || requestedView.relationship !== "FRIENDS") return;

    const requestedNick = nick;
    const previous = {
      relationship: requestedView.relationship,
      inviteCooldown: requestedView.inviteCooldown,
      gifts: requestedView.gifts,
      details: requestedView.details,
    };
    const seq = requestSeq.current + 1;
    requestSeq.current = seq;
    removalInFlight.current = requestedNick;
    setToast(null);

    setState(function applyOptimisticRemoval(current) {
      return current.status === "ready" && current.nick === requestedNick
        ? {
            ...current,
            relationship: "NONE",
            inviteCooldown: null,
            // A friend may see `FRIENDS`; `SECRET` never arrives from the server,
            // but the rule stays closed: only `PUBLIC` survives the removal.
            gifts: current.gifts.filter((gift) => gift.visibility === "PUBLIC"),
            details: null,
          }
        : current;
    });

    const result = await requestFriendRemoval(requestedNick, { relationship: profile, common });
    if (seq !== requestSeq.current || nickRef.current !== requestedNick) {
      // The route moved on: drop this answer and release only its own slot.
      if (removalInFlight.current === requestedNick) removalInFlight.current = null;
      return;
    }
    if (removalInFlight.current === requestedNick) removalInFlight.current = null;

    function stillThisProfile(current: ScreenState): boolean {
      return current.status === "ready" && current.nick === requestedNick;
    }

    if (result.status === "removed") {
      setFriendConfirmOpen(false);
      setToast({
        message: friends("toast.friendRemoved", { name: requestedView.owner.displayName }),
        tone: "info",
        nick: requestedNick,
      });
      // The server owns the wishlist and the relation: read them back.
      setAttempt((value) => value + 1);
      return;
    }

    setState(function rollbackRemoval(current) {
      return stillThisProfile(current)
        ? {
            ...current,
            relationship: previous.relationship,
            inviteCooldown: previous.inviteCooldown,
            gifts: previous.gifts,
            details: previous.details,
          }
        : current;
    });
    setFriendConfirmOpen(false);

    if (result.status === "expired") {
      const signedOut = await expireSession();
      if (!signedOut.ok) {
        setToast({
          message: signOutErrorMessage(signedOut, profile("relationship.network"), common),
          tone: "error",
          nick: requestedNick,
        });
      }
      return;
    }
    if (result.status === "missing") {
      setState({ status: "missing", nick: requestedNick, viewerId: viewer.id });
      return;
    }
    setToast({ message: result.message, tone: "error", nick: requestedNick });
  }

  function confirmFriendRemoval() {
    if (friendConfirmBusy) return;
    setFriendConfirmBusy(true);
    void removeFriendAction().finally(function release() {
      setFriendConfirmBusy(false);
    });
  }

  function cancelFriendRemoval() {
    if (friendConfirmBusy) return;
    setFriendConfirmOpen(false);
  }

  function askRemoveFriend() {
    setToast(null);
    setFriendConfirmOpen(true);
  }

  /**
   * Story 4.5 (FR-24, AD-10 step 4): a block cuts the friendship and both
   * subscriptions of the pair and hides each of them from the other (AD-7), so
   * the profile stops existing for this viewer: after the toast it leaves back
   * (or to `/community/friends` when the route was opened directly). There is no
   * optimistic state to roll back — nothing on this screen survives the press.
   */
  async function blockAction() {
    if (nick === null || blockInFlight.current === nick) return;
    const requestedView = view;
    if (requestedView.status !== "ready") return;

    const requestedNick = nick;
    blockInFlight.current = requestedNick;
    setToast(null);

    const result = await requestBlock(requestedNick, { profile, common });
    if (blockInFlight.current === requestedNick) blockInFlight.current = null;
    if (nickRef.current !== requestedNick) return;

    setBlockConfirmOpen(false);
    if (result.status === "blocked") {
      // `BLOCKED` and the idempotent `ALREADY_BLOCKED` are both successes.
      setToast({
        message: friends("toast.blocked", { name: requestedView.owner.displayName }),
        tone: "info",
        nick: requestedNick,
      });
      setLeaveAfterBlock(true);
      return;
    }
    if (result.status === "expired") {
      const signedOut = await expireSession();
      if (!signedOut.ok) {
        setToast({
          message: signOutErrorMessage(signedOut, profile("relationship.network"), common),
          tone: "error",
          nick: requestedNick,
        });
      }
      return;
    }
    if (result.status === "missing") {
      setState({ status: "missing", nick: requestedNick, viewerId: viewer.id });
      return;
    }
    setToast({ message: result.message, tone: "error", nick: requestedNick });
  }

  function confirmBlock() {
    if (blockConfirmBusy) return;
    setBlockConfirmBusy(true);
    void blockAction().finally(function release() {
      setBlockConfirmBusy(false);
    });
  }

  function cancelBlock() {
    if (blockConfirmBusy) return;
    setBlockConfirmOpen(false);
  }

  function askBlock() {
    setToast(null);
    setBlockConfirmOpen(true);
  }

  return (
    <Screen>
      <SafeArea>
        <Stack.Screen options={{ title: profile("pageTitle", { brand }) }} />
        <PageScroll testID="profile-page">
          <PageContainer>
            <Column
              size="wide"
              flexGrow={1}
              paddingHorizontal="$page-gutter medium:$page-gutter-lg"
              paddingTop="$page-gutter"
              gap="$2"
            >
              <YStack
                testID="profile-content"
                flexGrow={1}
                paddingTop="$2"
                paddingBottom="$section-gap"
                gap="$grid-gap"
              >
                {view.status === "loading" ? (
                  <LoadingCards
                    testID="profile-loading"
                    label={profile("loading")}
                    width={cardWidth}
                  />
                ) : view.status === "error" ? (
                  <RetryView
                    text={
                      view.kind === "network"
                        ? myWishlist("loadError")
                        : myWishlist("loadErrorGeneric")
                    }
                    label={myWishlist("retry")}
                    onPress={retry}
                  />
                ) : view.status === "missing" ? (
                  <YStack
                    testID="profile-not-found"
                    width="100%"
                    paddingVertical="$section-gap"
                  >
                    <Heading level={1} kind="display-sm" textAlign="center">
                      {profile("notFound")}
                    </Heading>
                  </YStack>
                ) : (
                  <>
                    <ProfileHeader
                      displayName={view.owner.displayName}
                      nickLabel={t("form.nickPreview", { nick: view.owner.nick })}
                      actionsLabel={profile("actionsLabel", {
                        name: view.owner.displayName,
                      })}
                      menuTitle={view.owner.displayName}
                      items={menuItems}
                    />
                    {view.details !== null ? (
                      <ProfileDetailsBlock details={view.details} />
                    ) : null}
                    <ProfileDatesBlock dates={view.dates} />
                    {/*
                      П4.2 (D-71): only the states without an action stay visible
                      as a chip — «Друзья», «Ожидает ответа», «Отклонено»; the live
                      invite window is the reason line of the disabled menu row.
                      An incoming invite has no chip: «Зовёт в друзья» belongs to
                      the notifications, and the menu offers the answer.
                    */}
                    {!ownProfile &&
                    (view.relationship === "FRIENDS" ||
                      view.relationship === "OUTGOING_PENDING" ||
                      view.inviteCooldown?.rejected === true ||
                      view.inviteCooldown !== null) ? (
                      <XStack
                        testID="profile-relation"
                        flexWrap="wrap"
                        alignItems="center"
                        gap="$2"
                      >
                        {view.relationship === "FRIENDS" ? (
                          <RelationshipChip
                            label={profile("relationship.chips.FRIENDS")}
                            testID="profile-relationship-chip"
                          />
                        ) : null}
                        {view.relationship === "OUTGOING_PENDING" ? (
                          <RelationshipChip
                            label={profile("relationship.chips.OUTGOING_PENDING")}
                            testID="profile-relationship-chip"
                          />
                        ) : null}
                        {view.inviteCooldown?.rejected === true ? (
                          <RelationshipChip
                            label={profile("relationship.chips.REJECTED")}
                            testID="profile-relationship-chip"
                          />
                        ) : null}
                        {view.inviteCooldown !== null &&
                        view.inviteCooldown.rejected !== true ? (
                          <Text
                            kind="caption"
                            tone="muted"
                            testID="profile-invite-cooldown"
                          >
                            {profile("relationship.cooldown", {
                              hours: view.inviteCooldown.hours,
                            })}
                          </Text>
                        ) : null}
                      </XStack>
                    ) : null}
                    {ownProfile ? (
                      <OwnerWishlist
                        onToast={function showOwnerWishlistToast(next) {
                          setOwnerToast(next);
                        }}
                      />
                    ) : allGifts.length === 0 ? (
                      <EmptyState title={wishlist("emptyTitle")} />
                    ) : (
                      <>
                        {activeGifts.length > 0 ? (
                          <CardGridList alignStart>
                            {activeGifts.map(function renderGift(gift) {
                              return (
                                <PublicGiftCard
                                  key={gift.id}
                                  gift={gift}
                                  width={cardWidth}
                                  ownerNick={view.owner.nick}
                                  heart
                                />
                              );
                            })}
                          </CardGridList>
                        ) : null}
                        {closedGifts.length > 0 ? (
                          <ClosedSection
                            label={closedCopy("sectionViewer")}
                            expanded={closedExpanded}
                            onToggle={function toggleClosed() {
                              setClosedExpanded((open) => !open);
                            }}
                            testID="profile-closed"
                            toggleTestID="profile-closed-toggle"
                          >
                            {closedGifts.map(function renderClosed(gift) {
                              return (
                                <PublicGiftCard
                                  key={gift.id}
                                  gift={gift}
                                  width={cardWidth}
                                  ownerNick={view.owner.nick}
                                  heart
                                />
                              );
                            })}
                          </ClosedSection>
                        ) : null}
                      </>
                    )}
                  </>
                )}
              </YStack>
              <SiteFooter />
            </Column>
          </PageContainer>
        </PageScroll>
        {toast !== null && toast.nick === nick ? (
          <ToastHost
            message={toast.message}
            tone={toast.tone}
            onDismiss={dismissToast}
            offsetBottom={spacing["page-gutter"]}
          />
        ) : null}
        {/* П4.1: a notice of the owner's list («Отмечено полученным», «Ссылка
            скопирована») is drawn here, on the screen, and not inside the scroll. */}
        {ownerToast !== null ? (
          <ToastHost
            message={ownerToast.message}
            tone={ownerToast.tone}
            action={ownerToast.action}
            actionRef={ownerToast.actionRef}
            durationMs={ownerToast.durationMs}
            onDismiss={function dismissOwnerToast() {
              setOwnerToast(null);
            }}
            offsetBottom={spacing["page-gutter"]}
          />
        ) : null}
        <ConfirmDialog
          variant="confirm"
          visible={friendConfirmOpen}
          title={friends("removeFriend.title", {
            name: view.status === "ready" ? view.owner.displayName : "",
          })}
          body={friends("removeFriend.body")}
          confirmLabel={friends("removeFriend.confirm")}
          cancelLabel={friends("removeFriend.cancel")}
          busy={friendConfirmBusy}
          onConfirm={confirmFriendRemoval}
          onCancel={cancelFriendRemoval}
          onClosed={function friendConfirmClosed() {
            setFriendConfirmBusy(false);
          }}
        />
        <BlockConfirm
          name={
            blockConfirmOpen && view.status === "ready" ? view.owner.displayName : null
          }
          busy={blockConfirmBusy}
          onConfirm={confirmBlock}
          onCancel={cancelBlock}
          onClosed={function blockClosed() {
            setBlockConfirmBusy(false);
          }}
        />
      </SafeArea>
    </Screen>
  );
}

ProfileScreen.displayName = "ProfileScreen";

/** A failed read: one line of text and the retry button. */
function RetryView({ text, label, onPress }: { text: string; label: string; onPress: () => void }) {
  return (
    <YStack
      width="100%"
      maxWidth="$max-form"
      alignSelf="center"
      paddingVertical="$4"
      gap="$grid-gap"
    >
      <Text tone="muted" textAlign="center">
        {text}
      </Text>
      <Button label={label} onPress={onPress} />
    </YStack>
  );
}

RetryView.displayName = "RetryView";

/**
 * «12 марта»: the day and the month of the interface locale, never a year — the
 * profile stores no year (AD-23, AD-29). The year 2000 only stands in for `Intl`,
 * which cannot format a day and a month without one; it is never displayed.
 */
function birthdayText(day: number, month: number, locale: string): string {
  const format = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" });
  return format.format(new Date(Date.UTC(2000, month - 1, day)));
}

/**
 * The country name in the reader's language from the built-in `Intl.DisplayNames`
 * (D-64.3); the stored value stays the ISO code and an unknown one falls back to
 * itself, so nothing ever throws on a value the list did not cover.
 */
function countryText(code: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** One line of the details block: the label and the value next to it. */
function DetailRow({ label, value, testID }: { label: string; value: string; testID: string }) {
  return (
    <XStack testID={testID} gap="$2" alignItems="baseline" flexWrap="wrap">
      <Text kind="caption" tone="muted">
        {label}
      </Text>
      <Text>{value}</Text>
    </XStack>
  );
}

DetailRow.displayName = "DetailRow";

/**
 * CLE-129/T8.4 (AD-7 ред. 2026-11-26, AD-29): the profile fields the server sent
 * in the optional `details` block. Only those five fields are drawn, and only the
 * non-empty ones: a profile with nothing filled in shows no block at all, so a
 * stranger cannot tell that the fields exist. «Обо мне» is plain text — React
 * escapes it, and its line breaks stay as written.
 */
function ProfileDetailsBlock({ details }: { details: ProfileDetails }) {
  const profile = useTranslations("app.profile");
  const locale = useLocale();

  const birthday =
    details.birthDay !== null &&
    details.birthMonth !== null &&
    isValidBirthDate(details.birthDay, details.birthMonth)
      ? birthdayText(details.birthDay, details.birthMonth, locale)
      : null;
  const gender =
    details.gender === null
      ? null
      : profile(details.gender === "MALE" ? "genderMale" : "genderFemale");
  const country =
    details.country === null ? null : countryText(details.country, locale);
  const about = details.about === null ? null : details.about.trim();

  if (birthday === null && gender === null && country === null && about === null) {
    return null;
  }

  return (
    <YStack
      testID="profile-details"
      width="100%"
      maxWidth="$max-content"
      gap="$2"
      padding="$3"
      borderWidth={1}
      borderColor="$border"
      borderRadius="$md"
      backgroundColor="$surface"
    >
      {birthday !== null ? (
        <DetailRow label={profile("birthday")} value={birthday} testID="profile-birthday" />
      ) : null}
      {gender !== null ? (
        <DetailRow label={profile("gender")} value={gender} testID="profile-gender" />
      ) : null}
      {country !== null ? (
        <DetailRow label={profile("country")} value={country} testID="profile-country" />
      ) : null}
      {about !== null && about !== "" ? (
        <YStack testID="profile-about" gap="$1">
          <Text kind="caption" tone="muted">
            {profile("about")}
          </Text>
          <Text>{about}</Text>
        </YStack>
      ) : null}
    </YStack>
  );
}

ProfileDetailsBlock.displayName = "ProfileDetailsBlock";
