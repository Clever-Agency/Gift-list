import type { CircleCard } from "@gift-list/contracts";
import {
  Check,
  Close,
  Column,
  EmptyState,
  Heading,
  IconButton,
  PageContainer,
  PageScroll,
  SafeArea,
  Screen,
  Text,
  View,
  XStack,
  YStack,
  restoreFocus,
  useThemeColor,
  type FocusTarget,
  type OverflowMenuItem,
} from "@gift-list/ui";
import { router, Stack } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl";
import type { ClientResult } from "@/api/client";
import { cancelFriendInvite } from "@/api/circle";
import { acceptFriendInvite, rejectFriendInvite } from "@/api/friend-invite";
import { subscribeToNick, unsubscribeFromNick } from "@/api/subscription";
import { PersonItem, RetryView, SkeletonList } from "@/community/circle-list-views";
import { CommunityNav } from "@/community/community-nav";
import type { CommunityCounts } from "@/community/sections";
import {
  addSectionFriend,
  loadMoreSectionRequests,
  patchSectionRequest,
  removeSectionPerson,
  restoreSectionList,
  restoreSectionRequests,
  retrySectionRequests,
  takeSectionRequest,
  useSectionPages,
  type SectionRequestsState,
} from "@/community/section-pages";
import { focusNeighbour, isNearListEnd } from "@/friends/circle-list";
import { useInviteBadgeOptional } from "@/navigation/invite-badge";
import { requestBlock } from "@/profile/block-action";
import { BlockConfirm } from "@/profile/block-confirm";
import { useAuth } from "@/session/auth-context";
import { mutationErrorMessage, signOutErrorMessage } from "@/session/form-issue";
import { InstallHint, useInstallHint } from "@/ui/install-hint";
import { useInstallHintPlacement } from "@/ui/install-hint-placement";
import { NotificationBell } from "@/ui/notification-bell";
import { SessionErrorScreen } from "@/ui/session-error-screen";
import { SessionLoadingScreen } from "@/ui/session-loading-screen";
import { SiteFooter } from "@/ui/site-footer";
import { ToastHost } from "@/ui/toast";
import { getBrandName } from "@/config/env";

/** One toast at a time, like the other pages of the section. */
type ToastState = { message: string; tone: "info" | "error" };

/** Story 4.5: the person a block confirm would take away and the rows around them. */
type BlockTarget = { card: CircleCard; rows: readonly CircleCard[] };

/** A failed read or action: the transport, the envelope or a broken contract. */
type FailedRequest =
  | { ok: false; invalid: true }
  | Exclude<ClientResult<unknown>, { ok: true }>;

/**
 * «Запросы» `/community/requests` (CLE-153/П5.5, D-68, D-81, `EXPERIENCE.md` →
 * «Сообщество»): the incoming invitations above, the outgoing ones below, the
 * section row above both. Every row is a link to the profile. An incoming request
 * shows its answer as the one visible action — the «Принять» and «Отклонить»
 * circles with their own names — and keeps «Заблокировать» in ⋮; an outgoing one
 * carries the «Ожидает ответа» chip and keeps «Отменить» in ⋮. There are no
 * buttons under the rows.
 *
 * Both halves and the incoming count come from one shared answer of the section
 * (`section-pages.ts`), so the counter above and the rows never disagree and
 * moving between the pages does not read the invites twice.
 */
export function RequestsPage() {
  const auth = useAuth();
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(
    function redirectAnonymous() {
      if (auth.state.status === "anonymous") {
        // The login screen owns the «Сессия закончилась» toast: it outlives this screen.
        router.replace({
          pathname: "/login",
          params: sessionExpired
            ? { next: "/community/requests", reason: "session_expired" }
            : { next: "/community/requests" },
        });
      }
    },
    [auth.state.status, sessionExpired],
  );

  function handleSessionExpired(expired: boolean) {
    setSessionExpired(expired);
  }

  if (auth.state.status === "error") {
    return <SessionErrorScreen onRetry={auth.retry} />;
  }

  if (auth.state.status !== "ready") return <SessionLoadingScreen />;

  return <RequestsContent nick={auth.state.user.nick} onSessionExpired={handleSessionExpired} />;
}

RequestsPage.displayName = "RequestsPage";

function RequestsContent({
  nick,
  onSessionExpired,
}: {
  nick: string;
  onSessionExpired: (expired: boolean) => void;
}) {
  const app = useTranslations("app");
  const community = useTranslations("app.community");
  const friends = useTranslations("app.friends");
  const profile = useTranslations("app.profile");
  const common = useTranslations("common");
  const brand = getBrandName();
  const auth = useAuth();
  const inviteBadge = useInviteBadgeOptional();
  // UX-DR11: on a wide browser window the install hint is the right column of the
  // root screen; below wide it lives on «Найти знакомых» и «Профиль».
  const installHint = useInstallHint();
  const hintPlacement = useInstallHintPlacement();
  const [toast, setToast] = useState<ToastState | null>(null);

  // The icons take plain colours (React Native has no `currentColor`): the filled
  // accept takes the primary text, the quiet decline the foreground.
  const acceptInk = useThemeColor("primary-foreground");
  const declineInk = useThemeColor("foreground");

  // The first pages of the section, the invites among them, and the counters above.
  const { pages } = useSectionPages(nick, function expireOnUnauthenticated() {
    void expireSession();
  });
  const requests: SectionRequestsState = pages.requests ?? { status: "loading" };

  // One action at a time: the other rows wait for the first answer.
  const inFlight = useRef<string | null>(null);
  const [pendingNick, setPendingNick] = useState<string | null>(null);

  // Story 4.5: the block confirm and its in-flight state.
  const [blockTarget, setBlockTarget] = useState<BlockTarget | null>(null);
  const [blockBusy, setBlockBusy] = useState(false);

  // Focus: the ⋮ of each row, so an action can put focus back; the page title is
  // the last resort of «Куда уходит фокус».
  const menuNodes = useRef(new Map<string, FocusTarget | null>());
  const headingNode = useRef<FocusTarget | null>(null);

  /**
   * The stored session is dead: `signOut` clears the token and marks the app
   * anonymous, and the guard above opens login with the reason. A failed
   * sign-out leaves the screen mounted and returns `false`.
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

  function startAction(card: CircleCard): boolean {
    if (inFlight.current !== null) return false;
    inFlight.current = card.nick;
    setPendingNick(card.nick);
    setToast(null);
    return true;
  }

  function finishAction(card: CircleCard) {
    if (inFlight.current !== card.nick) return;
    inFlight.current = null;
    setPendingNick(null);
  }

  /** The whole pair as one list: the focus rule walks it in reading order. */
  function allRows(): CircleCard[] {
    return requests.status === "ready" ? [...requests.incoming, ...requests.outgoing] : [];
  }

  /** The next pages of both halves start 200 px before the end of the page. */
  async function handleScroll(event: unknown) {
    if (!isNearListEnd(event)) return;
    const outcome = await loadMoreSectionRequests();
    if (outcome.status !== "failed") return;
    setToast({
      message:
        outcome.kind === "network"
          ? profile("subscription.network")
          : common("errors.generic"),
      tone: "error",
    });
  }

  /** The neighbour's ⋮ gets focus after a row disappears, else the page title. */
  function focusAfterRemoval(rows: readonly CircleCard[], personNick: string) {
    const next = focusNeighbour(
      rows.map(function rowNick(item) {
        return item.nick;
      }),
      personNick,
    );
    setTimeout(function moveFocus() {
      restoreFocus(next === null ? headingNode.current : menuNodes.current.get(next));
    }, 0);
  }

  /** A row that stays puts focus back on its own ⋮. */
  function focusSameRow(personNick: string) {
    setTimeout(function moveFocus() {
      restoreFocus(menuNodes.current.get(personNick));
    }, 0);
  }

  function registerMenuNode(personNick: string, node: FocusTarget | null) {
    menuNodes.current.set(personNick, node);
  }

  /** «Принять»: the row leaves the list and the friendship joins «Друзья (N)». */
  async function acceptRequest(card: CircleCard) {
    if (!startAction(card)) return;
    const snapshot = requests;
    if (snapshot.status !== "ready") {
      finishAction(card);
      return;
    }
    const rows = allRows();
    takeSectionRequest(card.nick);

    const result = await acceptFriendInvite(card.nick).finally(function release() {
      finishAction(card);
    });

    if (result.ok) {
      setToast({
        message: profile("relationship.toast.friends", { name: card.displayName }),
        tone: "info",
      });
      // Story 6.2: the incoming badge and the «Друзья» counter follow the server.
      inviteBadge?.refresh();
      // The accepted person joins the shared first page of «Друзья», so its
      // counter grows without a read of the list just for the number.
      addSectionFriend(card);
      focusAfterRemoval(rows, card.nick);
      return;
    }
    restoreSectionRequests(snapshot);
    await reportFailure(result);
  }

  /**
   * «Отклонить»: the row is gone and the screen never calls it «Отклонено» — the
   * pair cooldown belongs to the server and the other screens (Story 4.3).
   */
  async function rejectRequest(card: CircleCard) {
    if (!startAction(card)) return;
    const snapshot = requests;
    if (snapshot.status !== "ready") {
      finishAction(card);
      return;
    }
    const rows = allRows();
    takeSectionRequest(card.nick);

    const result = await rejectFriendInvite(card.nick).finally(function release() {
      finishAction(card);
    });

    if (result.ok) {
      inviteBadge?.refresh();
      focusAfterRemoval(rows, card.nick);
      return;
    }
    restoreSectionRequests(snapshot);
    await reportFailure(result);
  }

  /** «Отменить»: the sender withdrew their own pending invite; no confirm. */
  async function cancelRequest(card: CircleCard) {
    if (!startAction(card)) return;
    const snapshot = requests;
    if (snapshot.status !== "ready") {
      finishAction(card);
      return;
    }
    const rows = allRows();
    takeSectionRequest(card.nick);

    const result = await cancelFriendInvite(card.nick).finally(function release() {
      finishAction(card);
    });

    if (result.ok) {
      setToast({ message: friends("toast.inviteCancelled"), tone: "info" });
      inviteBadge?.refresh();
      focusAfterRemoval(rows, card.nick);
      return;
    }
    restoreSectionRequests(snapshot);
    await reportFailure(result);
  }

  /** A subscription of a pending invite: the row stays with its «Ожидает ответа». */
  async function toggleSubscription(card: CircleCard) {
    if (!startAction(card)) return;
    const snapshot = requests;
    if (snapshot.status !== "ready") {
      finishAction(card);
      return;
    }
    const wanted = !card.subscribed;
    patchSectionRequest(card.nick, { subscribed: wanted });

    const result = await (wanted ? subscribeToNick(card.nick) : unsubscribeFromNick(card.nick)).finally(
      function release() {
        finishAction(card);
      },
    );

    if (result.ok) {
      setToast({
        message: wanted
          ? profile("subscription.toast.subscribed")
          : profile("subscription.toast.unsubscribed"),
        tone: "info",
      });
      focusSameRow(card.nick);
      return;
    }
    restoreSectionRequests(snapshot);
    await reportFailure(result);
  }

  function askBlock(card: CircleCard) {
    setToast(null);
    setBlockTarget({ card, rows: allRows() });
  }

  /**
   * Story 4.5 (A-14, AD-10 step 4): a block cuts the friendship, both
   * subscriptions and the pending invites of the pair, so the person leaves every
   * list of the section at once. Every failure puts the lists back.
   */
  async function blockRow(target: BlockTarget) {
    const { card } = target;
    if (!startAction(card)) return;
    const snapshot = {
      friends: pages.friends,
      following: pages.following,
      followers: pages.followers,
      requests,
    };
    removeSectionPerson(card.nick);

    const result = await requestBlock(card.nick, { profile, common }).finally(function release() {
      finishAction(card);
    });

    if (result.status === "blocked") {
      // `BLOCKED` and the idempotent `ALREADY_BLOCKED` are both successes.
      setBlockTarget(null);
      setToast({
        message: friends("toast.blocked", { name: card.displayName }),
        tone: "info",
      });
      focusAfterRemoval(target.rows, card.nick);
      return;
    }
    restoreSectionList("friends", snapshot.friends);
    restoreSectionList("following", snapshot.following);
    restoreSectionList("followers", snapshot.followers);
    restoreSectionRequests(snapshot.requests);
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

  function dismissToast() {
    setToast(null);
  }

  /** The ⋮ of an incoming request: the answer is visible, «Заблокировать» is here. */
  function incomingItems(card: CircleCard): OverflowMenuItem[] {
    return [
      {
        key: "block",
        label: friends("menu.block"),
        destructive: true,
        onPress: function askBlockViaMenu() {
          askBlock(card);
        },
      },
    ];
  }

  /** The ⋮ of an outgoing request: «Отменить», the subscription back, the block last. */
  function outgoingItems(card: CircleCard): OverflowMenuItem[] {
    return [
      {
        key: "cancel",
        label: friends("actions.cancel"),
        onPress: function cancel() {
          void cancelRequest(card);
        },
      },
      {
        key: card.subscribed ? "unsubscribe" : "subscribe",
        label: card.subscribed
          ? profile("subscription.unsubscribe")
          : profile("subscription.subscribe"),
        onPress: function toggle() {
          void toggleSubscription(card);
        },
      },
      {
        key: "block",
        label: friends("menu.block"),
        destructive: true,
        onPress: function askBlockViaMenu() {
          askBlock(card);
        },
      },
    ];
  }

  /** The visible answer of an incoming request: two circles with their own names. */
  function answerActions(card: CircleCard) {
    const busy = pendingNick === card.nick;
    return (
      <XStack gap="$2" alignItems="center">
        <IconButton
          size="sm"
          shape="round"
          label={`${friends("actions.reject")}: ${card.displayName}`}
          icon={<Close size={16} color={declineInk} />}
          disabled={busy}
          onPress={function reject() {
            void rejectRequest(card);
          }}
          testID={`requests-reject-${card.nick}`}
        />
        <IconButton
          size="sm"
          shape="round"
          variant="primary"
          label={`${friends("actions.accept")}: ${card.displayName}`}
          icon={<Check size={16} color={acceptInk} />}
          disabled={busy}
          onPress={function accept() {
            void acceptRequest(card);
          }}
          testID={`requests-accept-${card.nick}`}
        />
      </XStack>
    );
  }

  // П5.1/П5.4/П5.5: the counters of the section row come from the shared first
  // pages; this page's own two halves answer «Запросы (N)». A list that has not
  // answered yet has no count, so the row never shows a guess as zero.
  const counts: CommunityCounts = {
    friends: pages.friends?.status === "ready" ? pages.friends.total : undefined,
    following: pages.following?.status === "ready" ? pages.following.total : undefined,
    followers: pages.followers?.status === "ready" ? pages.followers.total : undefined,
    requests: pages.requests?.status === "ready" ? pages.requests.incomingCount : undefined,
  };

  // The page title names the page, not the section: «Запросы — WishMoon».
  const pageTitle = community("pageTitle", { title: community("requests"), brand });

  return (
    <Screen>
      {/* A tab root: the bottom bar holds the home indicator (spec 6.2). */}
      <SafeArea>
        <Stack.Screen options={{ title: pageTitle }} />
        <PageScroll testID="requests-page" onScroll={handleScroll} scrollEventThrottle={16}>
          <PageContainer>
            <XStack flexGrow={1} width="100%" alignItems="stretch">
              <YStack flex={1} minWidth={0}>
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
                    <Heading level={1}>{community("requests")}</Heading>
                  </View>
                  <XStack justifyContent="flex-end" alignItems="center">
                    <NotificationBell />
                  </XStack>
                  <CommunityNav active="requests" counts={counts} />
                  <YStack
                    testID="requests-panel"
                    paddingTop="$2"
                    paddingBottom="$section-gap"
                    gap="$grid-gap"
                    flexGrow={1}
                  >
                    {requests.status === "loading" ? (
                      <SkeletonList testID="requests-loading" />
                    ) : requests.status === "error" ? (
                      <RetryView
                        text={
                          requests.kind === "network"
                            ? friends("loadError")
                            : friends("loadErrorGeneric")
                        }
                        onPress={retrySectionRequests}
                      />
                    ) : requests.incoming.length === 0 && requests.outgoing.length === 0 ? (
                      <EmptyState
                        title={friends("empty.requestsTitle")}
                        body={friends("empty.requestsBody")}
                      />
                    ) : (
                      <>
                        {requests.incoming.length > 0 ? (
                          <YStack gap="$2">
                            <Heading level={2} kind="heading">
                              {friends("requests.incoming")}
                            </Heading>
                            <YStack role="list">
                              {requests.incoming.map(function renderIncoming(card, index) {
                                return (
                                  <PersonItem
                                    key={card.nick}
                                    card={card}
                                    action={answerActions(card)}
                                    menu={incomingItems(card)}
                                    onMenuNode={registerMenuNode}
                                    divider={index > 0}
                                  />
                                );
                              })}
                            </YStack>
                          </YStack>
                        ) : null}
                        {requests.outgoing.length > 0 ? (
                          <YStack gap="$2">
                            <Heading level={2} kind="heading">
                              {friends("requests.outgoing")}
                            </Heading>
                            <YStack role="list">
                              {requests.outgoing.map(function renderOutgoing(card, index) {
                                return (
                                  <PersonItem
                                    key={card.nick}
                                    card={card}
                                    chip={profile("relationship.chips.OUTGOING_PENDING")}
                                    chipSize="control"
                                    menu={outgoingItems(card)}
                                    onMenuNode={registerMenuNode}
                                    divider={index > 0}
                                  />
                                );
                              })}
                            </YStack>
                          </YStack>
                        ) : null}
                        {requests.loadingMore ? (
                          <Text
                            kind="caption"
                            tone="muted"
                            textAlign="center"
                            testID="requests-loading-more"
                          >
                            {friends("list.loading")}
                          </Text>
                        ) : requests.incomingCursor === null && requests.outgoingCursor === null ? (
                          <Text
                            kind="caption"
                            tone="muted"
                            textAlign="center"
                            testID="requests-all-shown"
                          >
                            {friends("list.allShown", {
                              count: requests.incomingCount + requests.outgoing.length,
                            })}
                          </Text>
                        ) : null}
                      </>
                    )}
                  </YStack>
                  <SiteFooter />
                </Column>
              </YStack>
              {hintPlacement === "aside" && installHint.visible ? (
                <YStack
                  role="complementary"
                  testID="requests-aside"
                  width="$right-column"
                  flexShrink={0}
                  marginLeft="$column-gap"
                  paddingTop="$page-gutter"
                  paddingRight="$page-gutter-lg"
                >
                  <InstallHint onClose={installHint.dismiss} testID="install-hint" />
                </YStack>
              ) : null}
            </XStack>
          </PageContainer>
        </PageScroll>
        <BlockConfirm
          name={blockTarget?.card.displayName ?? null}
          busy={blockBusy}
          onConfirm={function confirmBlock() {
            if (blockTarget === null) return;
            setBlockBusy(true);
            void blockRow(blockTarget).finally(function release() {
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
        {toast ? <ToastHost message={toast.message} tone={toast.tone} onDismiss={dismissToast} /> : null}
      </SafeArea>
    </Screen>
  );
}

RequestsContent.displayName = "RequestsContent";
