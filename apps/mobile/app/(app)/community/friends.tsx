import type { CircleCard, Me } from "@gift-list/contracts";
import {
  Button,
  Column,
  EmptyState,
  Heading,
  PageContainer,
  PageScroll,
  Pressable,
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
import { router, Stack } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl";
import type { ClientResult } from "@/api/client";
import { fetchFriends, removeFriend } from "@/api/circle";
import {
  ListFooter,
  PersonItem,
  RetryView,
  SkeletonList,
  type CirclePageState,
} from "@/community/circle-list-views";
import { CommunityNav } from "@/community/community-nav";
import {
  loadMoreSectionList,
  removeSectionPerson,
  restoreSectionList,
  retrySectionList,
  takeSectionRow,
  useSectionPages,
} from "@/community/section-pages";
import type { CommunityCounts } from "@/community/sections";
import { appendCirclePage, focusNeighbour, isNearListEnd } from "@/friends/circle-list";
import { findContactsRoute } from "@/friends/find-contacts-route";
import { requestBlock } from "@/profile/block-action";
import { BlockConfirm } from "@/profile/block-confirm";
import { prepareUserSearchQuery } from "@/search/search-query";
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

/** One toast at a time, like the search and settings screens. */
type ToastState = { message: string; tone: "info" | "error" };

/** Story 4.5: the person a block confirm would take away and the rows around them. */
type BlockTarget = { card: CircleCard; rows: readonly CircleCard[] };

/** One constant for the whole screen; the documents name no other value. */
const SEARCH_DEBOUNCE_MS = 300;

/** A failed read or action: the transport, the envelope or a broken contract. */
type FailedRequest =
  | { ok: false; invalid: true }
  | Exclude<ClientResult<unknown>, { ok: true }>;

/**
 * «Друзья» `/community/friends` (Story 4.3, `EXPERIENCE.md` → «Сообщество»;
 * CLE-153/П5.3): the viewer's own circle on its own page. The section row above
 * is `CommunityNav` — links with counters, not tabs; the old `SegmentTabs` row is
 * gone from this page. The session gate is the same as on the other pages of the
 * section: an anonymous visitor leaves for login with a return here, and the
 * lists start only after `/me` answers.
 */
export default function CommunityFriendsScreen() {
  const auth = useAuth();
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(
    function redirectAnonymous() {
      if (auth.state.status === "anonymous") {
        // The login screen owns the «Сессия закончилась» toast: it outlives this screen.
        router.replace({
          pathname: "/login",
          params: sessionExpired
            ? { next: "/community/friends", reason: "session_expired" }
            : { next: "/community/friends" },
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

  return <FriendsContent user={auth.state.user} onSessionExpired={handleSessionExpired} />;
}

CommunityFriendsScreen.displayName = "CommunityFriendsScreen";

function FriendsContent({
  user,
  onSessionExpired,
}: {
  user: Me;
  onSessionExpired: (expired: boolean) => void;
}) {
  const app = useTranslations("app");
  const friends = useTranslations("app.friends");
  const profile = useTranslations("app.profile");
  const common = useTranslations("common");
  const brand = getBrandName();
  const auth = useAuth();
  // UX-DR11: on a wide browser window the install hint is the right column of
  // this root screen; below wide it lives on «Найти знакомых» и «Профиль».
  const installHint = useInstallHint();
  const hintPlacement = useInstallHintPlacement();
  const [toast, setToast] = useState<ToastState | null>(null);

  // CLE-153/П5.4: the first pages of the section live in one place, so this list
  // and the four counters above it come from the same answers; moving to «Я
  // подписан» or «Мои подписчики» does not read those lists again.
  const { pages } = useSectionPages(user.nick, function expireOnUnauthenticated() {
    void expireSession();
  });

  // Friends: the pinned search field, its debounced answer and the pages. The
  // unfiltered list is the shared first page; a query is answered here and never
  // replaces the whole circle the section row counts.
  const [query, setQuery] = useState("");
  const [queryList, setQueryList] = useState<CirclePageState>({ status: "idle" });
  const friendsRequest = useRef(0);

  // One action at a time across the list: a second row cannot start a request
  // while the first answer is still missing.
  const inFlight = useRef<string | null>(null);

  // Story 4.4: «Удалить из друзей» has its own confirm.
  const [friendConfirm, setFriendConfirm] = useState<CircleCard | null>(null);
  const [friendConfirmBusy, setFriendConfirmBusy] = useState(false);
  // Story 4.5: the block confirm and its in-flight state.
  const [blockTarget, setBlockTarget] = useState<BlockTarget | null>(null);
  const [blockBusy, setBlockBusy] = useState(false);

  // Focus: the ⋮ of each row, so an action can put focus back; the page title is
  // the last resort of «Куда уходит фокус».
  const menuNodes = useRef(new Map<string, FocusTarget | null>());
  const headingNode = useRef<FocusTarget | null>(null);

  const prepared = prepareUserSearchQuery(query);

  // The list on screen: the shared whole-circle first page, or the answer to the
  // friend search. D-52: the unfiltered count decides whether the field exists, so
  // a query with one hit does not hide the field that found it.
  const friendsList: CirclePageState =
    prepared === "" ? (pages.friends ?? { status: "loading" }) : queryList;
  const allFriendsTotal = pages.friends?.status === "ready" ? pages.friends.total : null;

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

  /** `GET /me/friends?q=` for the friend search; only the newest answer lands. */
  async function loadFriends(value: string, id: number) {
    const result = await fetchFriends(value);
    if (id !== friendsRequest.current) return;

    if (result.ok) {
      setQueryList({
        status: "ready",
        items: result.page.items,
        total: result.page.total,
        nextCursor: result.page.nextCursor,
        loadingMore: false,
      });
      return;
    }
    if ("code" in result && result.code === "UNAUTHENTICATED") {
      await expireSession();
      return;
    }
    setQueryList({
      status: "error",
      kind: "network" in result ? "network" : "generic",
    });
  }

  useEffect(
    function loadFriendsOnQuery() {
      const id = ++friendsRequest.current;
      if (prepared === "") {
        // The whole circle is the shared first page of the section; the search
        // answer of the previous query stays in `queryList` but is not shown.
        return;
      }

      const timer = setTimeout(function requestAfterPause() {
        void loadFriends(prepared, id);
      }, SEARCH_DEBOUNCE_MS);

      return function cancelQuery() {
        clearTimeout(timer);
        friendsRequest.current += 1;
      };
      // The request helper reads the latest auth callbacks; the normalized query
      // is the only trigger, like the search screen.
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [prepared],
  );

  function changeQuery(value: string) {
    // The field answers with skeletons while the pause runs, like the search
    // screen; whitespace around the same query is not a new search.
    if (prepareUserSearchQuery(value) !== prepared) setQueryList({ status: "loading" });
    setQuery(value);
  }

  function retryFriends() {
    if (prepared === "") {
      retrySectionList("friends");
      return;
    }
    setQueryList({ status: "loading" });
    void loadFriends(prepared, ++friendsRequest.current);
  }

  /**
   * The next page of the friends list; the server owns the order and the cursor.
   * The whole circle lives in the shared first page, a query answer is local.
   */
  async function loadMoreFriends() {
    if (prepared === "") {
      const outcome = await loadMoreSectionList("friends");
      if (outcome.status !== "failed") return;
      setToast({
        message:
          outcome.kind === "network"
            ? profile("subscription.network")
            : common("errors.generic"),
        tone: "error",
      });
      return;
    }
    if (queryList.status !== "ready") return;
    if (queryList.nextCursor === null || queryList.loadingMore) return;
    const id = friendsRequest.current;
    const cursor = queryList.nextCursor;
    setQueryList({ ...queryList, loadingMore: true });
    const result = await fetchFriends(prepared, cursor);
    if (id !== friendsRequest.current) return;

    if (result.ok) {
      setQueryList(function applyNextPage(current) {
        if (current.status !== "ready") return current;
        return {
          ...current,
          items: appendCirclePage(current.items, result.page.items),
          total: result.page.total,
          nextCursor: result.page.nextCursor,
          loadingMore: false,
        };
      });
      return;
    }
    if ("code" in result && result.code === "UNAUTHENTICATED") {
      await expireSession();
      return;
    }
    setQueryList(function stopSpinner(current) {
      return current.status === "ready" ? { ...current, loadingMore: false } : current;
    });
    await reportFailure(result);
  }

  /**
   * `EXPERIENCE.md` → Friends infinite list: the next page starts 200 px before
   * the end of the page. The event shape is read on both runtimes by
   * `isNearListEnd`; one page per approach, the in-flight flag stops a storm of
   * scroll events.
   */
  function handleScroll(event: unknown) {
    if (!isNearListEnd(event)) return;
    void loadMoreFriends();
  }

  /** The neighbour's ⋮ gets focus after a row disappears, else the page title. */
  function focusAfterRemoval(items: readonly CircleCard[], nick: string) {
    const next = focusNeighbour(
      items.map((item) => item.nick),
      nick,
    );
    setTimeout(function moveFocus() {
      restoreFocus(next === null ? headingNode.current : menuNodes.current.get(next));
    }, 0);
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

  function readyRows(state: CirclePageState): CircleCard[] {
    return state.status === "ready" ? state.items : [];
  }

  /** A ready list without one person; every other state is left as it is. */
  function withoutRow(state: CirclePageState, nick: string): CirclePageState {
    if (state.status !== "ready") return state;
    return {
      ...state,
      items: state.items.filter(function otherPerson(item) {
        return item.nick !== nick;
      }),
      total: Math.max(0, state.total - 1),
    };
  }

  function askBlock(card: CircleCard, rows: readonly CircleCard[]) {
    setToast(null);
    setBlockTarget({ card, rows });
  }

  /**
   * Story 4.4: either side of the friendship removes it; the confirm has said so.
   * The row leaves this list, and a subscription in either direction is not
   * touched (`EXPERIENCE.md` → правила).
   */
  async function removeFriendRow(card: CircleCard) {
    if (!startAction(card)) return;
    const state = friendsList;
    if (state.status !== "ready") {
      finishAction(card);
      return;
    }
    const searched = queryList;
    const stored = pages.friends;
    // The whole circle of the section loses a row even when the removal started
    // from a search answer, so the counter above stays true.
    takeSectionRow("friends", card.nick);
    if (prepared !== "") setQueryList(withoutRow(state, card.nick));

    const result = await removeFriend(card.nick).finally(function release() {
      finishAction(card);
    });

    if (result.ok) {
      // `REMOVED` and the idempotent `ALREADY_REMOVED` are both successes.
      setFriendConfirm(null);
      setToast({
        message: friends("toast.friendRemoved", { name: card.displayName }),
        tone: "info",
      });
      focusAfterRemoval(state.items, card.nick);
      return;
    }
    restoreSectionList("friends", stored);
    if (prepared !== "") setQueryList(searched);
    setFriendConfirm(null);
    await reportFailure(result);
  }

  /** The ⋮ of a friend: both actions are destructive, «Заблокировать» is last. */
  function friendItems(card: CircleCard): OverflowMenuItem[] {
    return [
      {
        key: "remove-friend",
        label: friends("menu.removeFriend"),
        destructive: true,
        onPress: function askRemoveFriend() {
          setToast(null);
          setFriendConfirm(card);
        },
      },
      {
        key: "block",
        label: friends("menu.block"),
        destructive: true,
        onPress: function askBlockViaMenu() {
          askBlock(card, readyRows(friendsList));
        },
      },
    ];
  }

  /**
   * Story 4.5 (A-14, AD-10 step 4): a block cuts the friendship, both
   * subscriptions and the pending invites of the pair, so the person leaves every
   * list of the section at once and the counters follow. The server keeps the
   * reservations of the viewer's wishes. A failure puts the lists back.
   */
  async function blockRow(target: BlockTarget) {
    const { card } = target;
    if (!startAction(card)) return;
    const stored = {
      friends: pages.friends,
      following: pages.following,
      followers: pages.followers,
    };
    const searched = queryList;
    removeSectionPerson(card.nick);
    if (prepared !== "") setQueryList(withoutRow(queryList, card.nick));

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
    restoreSectionList("friends", stored.friends);
    restoreSectionList("following", stored.following);
    restoreSectionList("followers", stored.followers);
    if (prepared !== "") setQueryList(searched);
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

  function openSearch(query?: string) {
    if (query === undefined || query === "") {
      router.push("/community/search");
      return;
    }
    router.push({ pathname: "/community/search", params: { q: query } });
  }

  function openFindContacts() {
    // Story 6.5: the browser explains the missing contacts sync first; the phone
    // keeps its current shortcut to the search (`find-contacts-route.native.ts`).
    router.push(findContactsRoute());
  }

  function dismissToast() {
    setToast(null);
  }

  function registerMenuNode(nick: string, node: FocusTarget | null) {
    menuNodes.current.set(nick, node);
  }

  // CLE-153/П5.4: the counters of the section row come from the shared first
  // pages; the friends count is the whole-circle page, never the search answer. A
  // list that has not answered yet has no count, so the row never shows a guess as
  // zero.
  const sectionCounts: CommunityCounts = {
    friends: pages.friends?.status === "ready" ? pages.friends.total : undefined,
    following: pages.following?.status === "ready" ? pages.following.total : undefined,
    followers: pages.followers?.status === "ready" ? pages.followers.total : undefined,
    requests: pages.requests?.status === "ready" ? pages.requests.incomingCount : undefined,
  };

  const pageTitle = friends("pageTitle", { brand });
  // D-52: the field appears with the third friend and stays while a query exists.
  const totalFriends =
    prepared === "" && friendsList.status === "ready" ? friendsList.total : allFriendsTotal;
  const searchVisible = (totalFriends ?? 0) >= 3 || prepared !== "";

  return (
    <Screen>
      {/* A tab root: the bottom bar holds the home indicator (spec 6.2). */}
      <SafeArea>
        <Stack.Screen options={{ title: pageTitle }} />
        <PageScroll
          testID="friends-page"
          keyboardShouldPersistTaps="handled"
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
                    <Heading level={1}>{friends("title")}</Heading>
                  </View>
                  <XStack justifyContent="flex-end" alignItems="center">
                    <NotificationBell />
                  </XStack>
                  {/* The section row of five addresses with their counters; the
                      old segment row is gone from «Друзьям» (CLE-153/П5.3). */}
                  <CommunityNav active="friends" counts={sectionCounts} />
                  <YStack paddingTop="$2" paddingBottom="$section-gap" gap="$grid-gap" flexGrow={1}>
                    <YStack testID="friends-panel" flexGrow={1} gap="$grid-gap">
                      {searchVisible ? (
                        <SearchField
                          label={friends("friendsSearch.label")}
                          placeholder={friends("friendsSearch.label")}
                          value={query}
                          onChangeText={changeQuery}
                          clearLabel={friends("friendsSearch.clear")}
                          testID="friends-search-input"
                          input={{
                            autoCapitalize: "none",
                            autoCorrect: false,
                            returnKeyType: "search",
                          }}
                        />
                      ) : null}
                      {searchVisible && friendsList.status === "ready" && friendsList.total > 0 ? (
                        <Text kind="caption" tone="muted" testID="friends-counter">
                          {friends("friendsSearch.counter", {
                            shown: friendsList.items.length,
                            total: friendsList.total,
                          })}
                        </Text>
                      ) : null}
                      {friendsList.status === "loading" || friendsList.status === "idle" ? (
                        <SkeletonList testID="friends-loading" />
                      ) : friendsList.status === "error" ? (
                        <RetryView
                          text={
                            friendsList.kind === "network"
                              ? friends("loadError")
                              : friends("loadErrorGeneric")
                          }
                          onPress={retryFriends}
                        />
                      ) : friendsList.items.length === 0 ? (
                        prepared === "" ? (
                          <EmptyState
                            title={friends("empty.friendsTitle")}
                            body={friends("empty.friendsBody")}
                            action={
                              <Button label={friends("findContacts")} onPress={openFindContacts} />
                            }
                          />
                        ) : (
                          <YStack
                            width="100%"
                            maxWidth="$max-form"
                            alignSelf="center"
                            gap="$grid-gap"
                            paddingVertical="$section-gap"
                          >
                            <Heading level={2} kind="display-sm" textAlign="center">
                              {friends("friendsSearch.emptyTitle", { query: prepared })}
                            </Heading>
                            <Text tone="muted" textAlign="center">
                              {friends("friendsSearch.emptyBody")}
                            </Text>
                            <Pressable
                              role="button"
                              onPress={function searchEveryone() {
                                openSearch(prepared);
                              }}
                              alignSelf="center"
                              minHeight="$touch-target"
                              justifyContent="center"
                            >
                              <Text kind="button" tone="primary">
                                {friends("searchAll")}
                              </Text>
                            </Pressable>
                          </YStack>
                        )
                      ) : (
                        <>
                          <YStack role="list">
                            {friendsList.items.map(function renderFriend(card, index) {
                              return (
                                <PersonItem
                                  key={card.nick}
                                  card={card}
                                  menu={friendItems(card)}
                                  onMenuNode={registerMenuNode}
                                  divider={index > 0}
                                />
                              );
                            })}
                          </YStack>
                          <ListFooter state={friendsList} testID="friends" />
                        </>
                      )}
                    </YStack>
                  </YStack>
                  <SiteFooter />
                </Column>
              </YStack>
              {hintPlacement === "aside" && installHint.visible ? (
                <YStack
                  role="complementary"
                  testID="friends-aside"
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
          visible={friendConfirm !== null}
          title={friends("removeFriend.title", { name: friendConfirm?.displayName ?? "" })}
          body={friends("removeFriend.body")}
          confirmLabel={friends("removeFriend.confirm")}
          cancelLabel={friends("removeFriend.cancel")}
          busy={friendConfirmBusy}
          onConfirm={function confirmRemoveFriend() {
            if (friendConfirm === null) return;
            setFriendConfirmBusy(true);
            void removeFriendRow(friendConfirm).finally(function release() {
              setFriendConfirmBusy(false);
            });
          }}
          onCancel={function cancelRemoveFriend() {
            if (friendConfirmBusy) return;
            setFriendConfirm(null);
          }}
          onClosed={function friendConfirmClosed() {
            setFriendConfirmBusy(false);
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

FriendsContent.displayName = "FriendsContent";
