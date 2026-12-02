import {
  USER_SEARCH_QUERY_MAX,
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
  type FocusTarget,
} from "@gift-list/ui";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl";
import { searchUsers } from "@/api/search";
import {
  PersonItem,
  RetryView,
  SkeletonList,
} from "@/community/circle-list-views";
import { CommunityNav } from "@/community/community-nav";
import type { CommunitySession } from "@/community/community-session";
import { useSectionPages } from "@/community/section-pages";
import { usePersonRowActions, type PersonRowToast } from "@/community/person-row-actions";
import type { CommunityCounts } from "@/community/sections";
import { findContactsRoute } from "@/friends/find-contacts-route";
import { prepareUserSearchQuery } from "@/search/search-query";
import { useAuth } from "@/session/auth-context";
import { signOutErrorMessage } from "@/session/form-issue";
import { paramValue } from "@/session/return-path";
import { NotificationBell } from "@/ui/notification-bell";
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

/** One constant for the whole screen; the documents name no other value. */
const SEARCH_DEBOUNCE_MS = 300;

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

  if (auth.state.status !== "ready" || !auth.community) return <SessionLoadingScreen />;

  return (
    <SearchScreenContent
      key={auth.state.user.id}
      session={auth.community}
      nick={auth.state.user.nick}
      onSessionExpired={handleSessionExpired}
    />
  );
}

SearchScreen.displayName = "SearchScreen";

function SearchScreenContent({
  session,
  nick,
  onSessionExpired,
}: {
  session: CommunitySession;
  nick: string;
  onSessionExpired: (expired: boolean) => void;
}) {
  const app = useTranslations("app");
  const search = useTranslations("app.search");
  const community = useTranslations("app.community");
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
  const [toast, setToast] = useState<PersonRowToast | null>(null);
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
    const revision = session.getRevision();
    const result = await searchUsers(value);
    if (id !== latest.current || !session.isLive()) return;

    if (result.ok) {
      setAnswer(function reconcileAnswer() {
        return { status: "ready", query: value, users: session.reconcile(result.users, revision) };
      });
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

  function updateUsers(update: (users: UserSearchCard[]) => UserSearchCard[]) {
    setAnswer(function applyToCurrentQuery(current) {
      if (current?.status !== "ready" || current.query !== prepared) return current;
      const users = update(current.users);
      return users === current.users ? current : { ...current, users };
    });
  }

  function updateConfirmedUsers(update: (users: UserSearchCard[]) => UserSearchCard[]) {
    setAnswer(function applyToLatestAnswer(current) {
      if (current?.status !== "ready") return current;
      return { ...current, users: update(current.users) };
    });
  }

  const rowActions = usePersonRowActions({
    session, updateUsers, updateConfirmedUsers, expireSession, headingNode, onToast: setToast,
  });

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
              <XStack alignSelf="flex-start">
                <Button
                  label={friends("findContacts")}
                  variant="ghost"
                  onPress={openFindContacts}
                  testID="search-find-contacts"
                />
              </XStack>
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
                      const chip = rowActions.rowChip(user, ownProfile);
                      return (
                        <PersonItem
                          key={user.nick}
                          card={user}
                          chip={chip?.label}
                          chipSize={chip?.size}
                          menu={ownProfile ? undefined : rowActions.menu(user, current.users)}
                          onMenuNode={rowActions.registerMenuNode}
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
        {rowActions.dialogs}
      </SafeArea>
    </Screen>
  );
}

SearchScreenContent.displayName = "SearchScreenContent";
