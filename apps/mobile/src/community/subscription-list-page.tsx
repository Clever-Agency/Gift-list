import type { CircleCard } from "@gift-list/contracts";
import {
  Column,
  EmptyState,
  Heading,
  PageContainer,
  PageScroll,
  SafeArea,
  Screen,
  Text,
  View,
  XStack,
  YStack,
  restoreFocus,
  type FocusTarget,
  type OverflowMenuItem,
} from "@gift-list/ui";
import { router, Stack } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl";
import type { ClientResult } from "@/api/client";
import { removeSubscriber } from "@/api/circle";
import { sendFriendInvite } from "@/api/friend-invite";
import { subscribeToNick, unsubscribeFromNick } from "@/api/subscription";
import { ListFooter, PersonItem, RetryView, SkeletonList } from "@/community/circle-list-views";
import { CommunityNav } from "@/community/community-nav";
import type { CommunityCounts } from "@/community/sections";
import {
  loadMoreSectionList,
  patchSectionRow,
  reloadSectionList,
  removeSectionPerson,
  restoreSectionList,
  retrySectionList,
  takeSectionRow,
  useSectionPages,
  type SectionListState,
} from "@/community/section-pages";
import { focusNeighbour, isNearListEnd } from "@/friends/circle-list";
import { requestBlock } from "@/profile/block-action";
import { BlockConfirm } from "@/profile/block-confirm";
import { useAuth } from "@/session/auth-context";
import { mutationErrorMessage, signOutErrorMessage } from "@/session/form-issue";
import { ConfirmDialog } from "@/ui/confirm-dialog";
import { InstallHint, useInstallHint } from "@/ui/install-hint";
import { useInstallHintPlacement } from "@/ui/install-hint-placement";
import { NotificationBell } from "@/ui/notification-bell";
import { SessionErrorScreen } from "@/ui/session-error-screen";
import { SessionLoadingScreen } from "@/ui/session-loading-screen";
import { SiteFooter } from "@/ui/site-footer";
import { ToastHost } from "@/ui/toast";
import { getBrandName } from "@/config/env";

/** «Я подписан» and «Мои подписчики»: one list each, the same page around it. */
export type SubscriptionListKind = "following" | "followers";

/** One toast at a time, like the other pages of the section. */
type ToastState = { message: string; tone: "info" | "error" };

/** Story 4.5: the person a block confirm would take away and the rows around them. */
type BlockTarget = { card: CircleCard; rows: readonly CircleCard[] };

/** A failed read or action: the transport, the envelope or a broken contract. */
type FailedRequest =
  | { ok: false; invalid: true }
  | Exclude<ClientResult<unknown>, { ok: true }>;

/**
 * «Я подписан» `/community/following` and «Мои подписчики» `/community/followers`
 * (CLE-153/П5.4, `EXPERIENCE.md` → «Сообщество»): each list has its own page, its
 * own `h1` and the section row above it. The first page and the counter come from
 * one shared answer of the section (`section-pages.ts`), so the counter and the
 * rows never disagree and moving between the pages does not read a list twice.
 * Every row is a link to the profile; «Отписаться», «Подписаться» and «Убрать
 * подписчика» live in the ⋮ menu, never as buttons under the row.
 */
export function SubscriptionListPage({ kind }: { kind: SubscriptionListKind }) {
  const auth = useAuth();
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(
    function redirectAnonymous() {
      if (auth.state.status === "anonymous") {
        // The login screen owns the «Сессия закончилась» toast: it outlives this screen.
        router.replace({
          pathname: "/login",
          params: sessionExpired
            ? { next: `/community/${kind}`, reason: "session_expired" }
            : { next: `/community/${kind}` },
        });
      }
    },
    [auth.state.status, sessionExpired, kind],
  );

  function handleSessionExpired(expired: boolean) {
    setSessionExpired(expired);
  }

  if (auth.state.status === "error") {
    return <SessionErrorScreen onRetry={auth.retry} />;
  }

  if (auth.state.status !== "ready") return <SessionLoadingScreen />;

  return (
    <SubscriptionContent
      kind={kind}
      nick={auth.state.user.nick}
      onSessionExpired={handleSessionExpired}
    />
  );
}

SubscriptionListPage.displayName = "SubscriptionListPage";

function SubscriptionContent({
  kind,
  nick,
  onSessionExpired,
}: {
  kind: SubscriptionListKind;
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
  // UX-DR11: on a wide browser window the install hint is the right column of the
  // root screen; below wide it lives on «Найти знакомых» and «Профиль».
  const installHint = useInstallHint();
  const hintPlacement = useInstallHintPlacement();
  const [toast, setToast] = useState<ToastState | null>(null);

  // The first pages of the section, this list among them, and the counters above.
  const { pages } = useSectionPages(nick, function expireOnUnauthenticated() {
    void expireSession();
  });
  const list: SectionListState = pages[kind] ?? { status: "loading" };

  // One action at a time: a second row cannot start a request while the first
  // answer is still missing.
  const inFlight = useRef<string | null>(null);

  // The subscriber confirm (`EXPERIENCE.md` → правила confirm).
  const [subscriberConfirm, setSubscriberConfirm] = useState<CircleCard | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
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
    setToast(null);
    return true;
  }

  function finishAction(card: CircleCard) {
    if (inFlight.current === card.nick) inFlight.current = null;
  }

  function readyRows(): CircleCard[] {
    return list.status === "ready" ? list.items : [];
  }

  /**
   * The next page of the owned list. `EXPERIENCE.md` → Friends infinite list: it
   * starts 200 px before the end of the page; one page per approach, the
   * in-flight flag stops a storm of scroll events.
   */
  async function loadMore() {
    const outcome = await loadMoreSectionList(kind);
    if (outcome.status !== "failed") return;
    setToast({
      message:
        outcome.kind === "network"
          ? profile("subscription.network")
          : common("errors.generic"),
      tone: "error",
    });
  }

  async function handleScroll(event: unknown) {
    if (!isNearListEnd(event)) return;
    await loadMore();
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

  function patchRow(personNick: string, patch: Partial<CircleCard>) {
    patchSectionRow(kind, personNick, patch);
  }

  /**
   * «Отписаться» has no confirm. On «Я подписан» the row leaves the list; on «Мои
   * подписчики» it stays and only the viewer's own edge goes away (`EXPERIENCE.md`
   * → правила). Stopping to follow a subscriber also takes them out of the
   * following list, so that first page is read again quietly.
   */
  async function unsubscribeRow(card: CircleCard) {
    if (!startAction(card)) return;
    const snapshot = list;
    if (snapshot.status !== "ready") {
      finishAction(card);
      return;
    }

    if (kind === "following") takeSectionRow("following", card.nick);
    else patchRow(card.nick, { subscribed: false });

    const result = await unsubscribeFromNick(card.nick).finally(function release() {
      finishAction(card);
    });

    if (result.ok) {
      setToast({ message: profile("subscription.toast.unsubscribed"), tone: "info" });
      if (kind === "following") focusAfterRemoval(snapshot.items, card.nick);
      else focusSameRow(card.nick);
      if (kind === "followers") reloadSectionList("following");
      return;
    }
    restoreSectionList(kind, snapshot);
    await reportFailure(result);
  }

  /** «Подписаться» in answer to a subscriber: the row stays, the chip changes. */
  async function subscribeRow(card: CircleCard) {
    if (!startAction(card)) return;
    const snapshot = list;
    if (snapshot.status !== "ready") {
      finishAction(card);
      return;
    }
    patchRow(card.nick, { subscribed: true });

    const result = await subscribeToNick(card.nick).finally(function release() {
      finishAction(card);
    });

    if (result.ok) {
      setToast({ message: profile("subscription.toast.subscribed"), tone: "info" });
      focusSameRow(card.nick);
      reloadSectionList("following");
      return;
    }
    restoreSectionList(kind, snapshot);
    await reportFailure(result);
  }

  /** A subscriber removed by the profile owner: optimistic, the confirm has said so. */
  async function removeSubscriberRow(card: CircleCard) {
    if (!startAction(card)) return;
    const snapshot = list;
    if (snapshot.status !== "ready") {
      finishAction(card);
      return;
    }
    takeSectionRow("followers", card.nick);

    const result = await removeSubscriber(nick, card.nick).finally(function release() {
      finishAction(card);
    });

    if (result.ok) {
      setSubscriberConfirm(null);
      setToast({
        message: friends("toast.subscriberRemoved", { name: card.displayName }),
        tone: "info",
      });
      focusAfterRemoval(snapshot.items, card.nick);
      return;
    }
    restoreSectionList("followers", snapshot);
    setSubscriberConfirm(null);
    await reportFailure(result);
  }

  async function addFriend(card: CircleCard) {
    if (!startAction(card)) return;
    const result = await sendFriendInvite(card.nick).finally(function release() {
      finishAction(card);
    });

    if (result.ok) {
      const becameFriends =
        result.outcome === "FRIENDS_CREATED" || result.outcome === "ALREADY_FRIENDS";
      setToast({
        message: becameFriends
          ? profile("relationship.toast.friends", { name: card.displayName })
          : profile("relationship.toast.invited"),
        tone: "info",
      });
      focusSameRow(card.nick);
      return;
    }
    await reportFailure(result);
  }

  function askBlock(card: CircleCard) {
    setToast(null);
    setBlockTarget({ card, rows: readyRows() });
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

  /** The ⋮ of «Я подписан»: the table minus «Удалить из друзей». */
  function followingItems(card: CircleCard): OverflowMenuItem[] {
    const items: OverflowMenuItem[] = [];
    if (card.relationship === "NONE") {
      items.push({
        key: "friend",
        label: profile("relationship.addFriend"),
        onPress: function inviteFriend() {
          void addFriend(card);
        },
      });
    }
    items.push({
      key: "unsubscribe",
      label: profile("subscription.unsubscribe"),
      onPress: function unsubscribe() {
        void unsubscribeRow(card);
      },
    });
    items.push({
      key: "block",
      label: friends("menu.block"),
      destructive: true,
      onPress: function askBlockViaMenu() {
        askBlock(card);
      },
    });
    return items;
  }

  /** The ⋮ of «Мои подписчики»: the subscription back and the removal with confirm. */
  function followerItems(card: CircleCard): OverflowMenuItem[] {
    const items: OverflowMenuItem[] = [];
    if (card.relationship === "NONE") {
      items.push({
        key: "friend",
        label: profile("relationship.addFriend"),
        onPress: function inviteFriend() {
          void addFriend(card);
        },
      });
    }
    items.push(
      card.subscribed
        ? {
            key: "unsubscribe",
            label: profile("subscription.unsubscribe"),
            onPress: function unsubscribe() {
              void unsubscribeRow(card);
            },
          }
        : {
            key: "subscribe",
            label: profile("subscription.subscribe"),
            onPress: function subscribe() {
              void subscribeRow(card);
            },
          },
    );
    items.push({
      key: "remove-subscriber",
      label: friends("menu.removeSubscriber"),
      onPress: function askRemove() {
        setSubscriberConfirm(card);
      },
    });
    items.push({
      key: "block",
      label: friends("menu.block"),
      destructive: true,
      onPress: function askBlockViaMenu() {
        askBlock(card);
      },
    });
    return items;
  }

  // П5.1/П5.4: the counters of the section row come from the shared first pages;
  // the list of this page answers its own counter. A list that has not answered
  // yet has no count, so the row never shows a guess as zero.
  const counts: CommunityCounts = {
    friends: pages.friends?.status === "ready" ? pages.friends.total : undefined,
    following: pages.following?.status === "ready" ? pages.following.total : undefined,
    followers: pages.followers?.status === "ready" ? pages.followers.total : undefined,
    requests: pages.requests?.status === "ready" ? pages.requests.incomingCount : undefined,
  };

  // The page title names the page, not the section: «Я подписан — WishMoon».
  const pageTitle = community("pageTitle", { title: community(kind), brand });

  return (
    <Screen>
      {/* A tab root: the bottom bar holds the home indicator (spec 6.2). */}
      <SafeArea>
        <Stack.Screen options={{ title: pageTitle }} />
        <PageScroll
          testID={`${kind}-page`}
          onScroll={handleScroll}
          scrollEventThrottle={16}
        >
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
                    <Heading level={1}>{community(kind)}</Heading>
                  </View>
                  <XStack justifyContent="flex-end" alignItems="center">
                    <NotificationBell />
                  </XStack>
                  <CommunityNav active={kind} counts={counts} />
                  <YStack
                    testID={`${kind}-panel`}
                    paddingTop="$2"
                    paddingBottom="$section-gap"
                    gap="$grid-gap"
                    flexGrow={1}
                  >
                    {list.status === "loading" ? (
                      <SkeletonList testID={`${kind}-loading`} />
                    ) : list.status === "error" ? (
                      <RetryView
                        text={
                          list.kind === "network"
                            ? friends("loadError")
                            : friends("loadErrorGeneric")
                        }
                        onPress={function retry() {
                          retrySectionList(kind);
                        }}
                      />
                    ) : list.items.length === 0 ? (
                      <EmptyState
                        title={
                          kind === "following"
                            ? friends("empty.subscribedTitle")
                            : friends("empty.subscribersTitle")
                        }
                        body={
                          kind === "following"
                            ? friends("empty.subscribedBody")
                            : friends("empty.subscribersBody")
                        }
                      />
                    ) : (
                      <>
                        <YStack role="list">
                          {list.items.map(function renderPerson(card, index) {
                            // DESIGN.md → Мелкие элементы: «Я подписан» — the
                            // relation is obvious; «Мои подписчики» keeps the chip
                            // that tells «Подписан на вас» from «Взаимная подписка».
                            const chip =
                              kind === "followers"
                                ? card.subscribed
                                  ? profile("relationship.chips.MUTUAL")
                                  : profile("relationship.chips.FOLLOWS_YOU")
                                : undefined;
                            return (
                              <PersonItem
                                key={card.nick}
                                card={card}
                                chip={chip}
                                menu={
                                  kind === "following"
                                    ? followingItems(card)
                                    : followerItems(card)
                                }
                                onMenuNode={registerMenuNode}
                                divider={index > 0}
                              />
                            );
                          })}
                        </YStack>
                        <ListFooter state={list} testID={kind} />
                      </>
                    )}
                  </YStack>
                  <SiteFooter />
                </Column>
              </YStack>
              {hintPlacement === "aside" && installHint.visible ? (
                <YStack
                  role="complementary"
                  testID={`${kind}-aside`}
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
        <ConfirmDialog
          variant="confirm"
          visible={subscriberConfirm !== null}
          title={friends("removeSubscriber.title")}
          body={friends("removeSubscriber.body", {
            name: subscriberConfirm?.displayName ?? "",
          })}
          confirmLabel={friends("removeSubscriber.confirm")}
          cancelLabel={friends("removeSubscriber.cancel")}
          busy={confirmBusy}
          onConfirm={function confirmRemove() {
            if (subscriberConfirm === null) return;
            setConfirmBusy(true);
            void removeSubscriberRow(subscriberConfirm).finally(function release() {
              setConfirmBusy(false);
            });
          }}
          onCancel={function cancelRemove() {
            if (confirmBusy) return;
            setSubscriberConfirm(null);
          }}
          onClosed={function confirmClosed() {
            setConfirmBusy(false);
          }}
        />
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

SubscriptionContent.displayName = "SubscriptionContent";
