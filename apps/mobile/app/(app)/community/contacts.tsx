import {
  Button,
  Column,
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
} from "@gift-list/ui";
import { router, Stack } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslations } from "use-intl";
import { CommunityNav } from "@/community/community-nav";
import { useSectionPages } from "@/community/section-pages";
import type { CommunityCounts } from "@/community/sections";
import { getBrandName } from "@/config/env";
import { useAuth } from "@/session/auth-context";
import { prepareUserSearchQuery } from "@/search/search-query";
import { InstallHint, useInstallHint } from "@/ui/install-hint";
import { useInstallHintPlacement } from "@/ui/install-hint-placement";
import { NotificationBell } from "@/ui/notification-bell";
import { SessionErrorScreen } from "@/ui/session-error-screen";
import { SessionLoadingScreen } from "@/ui/session-loading-screen";
import { SiteFooter } from "@/ui/site-footer";

/**
 * «Найти знакомых» `/community/contacts` in a browser (Story 6.5, UX-DR11; the
 * address is Story 6.9 / CLE-152/П4.6): the phone syncs the address book
 * (Story 8.1), the browser does not. The page is the search subpage of the
 * section (CLE-153/П5.6): the row of five links marks «Поиск», the install hint
 * sits at the top while it is open, and the same search by nick and name is one
 * press away. The old `/friends/contacts` address redirects here.
 */
export default function FindContactsScreen() {
  const auth = useAuth();
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(
    function redirectAnonymous() {
      if (auth.state.status === "anonymous") {
        // The login screen owns the «Сессия закончилась» toast: it outlives this screen.
        router.replace({
          pathname: "/login",
          params: sessionExpired
            ? { next: "/community/contacts", reason: "session_expired" }
            : { next: "/community/contacts" },
        });
      }
    },
    [auth.state.status, sessionExpired],
  );

  function handleSessionExpired(expired: boolean) {
    setSessionExpired(expired);
  }

  if (auth.state.status === "error") {
    return <SessionErrorScreen size="form" onRetry={auth.retry} />;
  }

  if (auth.state.status !== "ready") return <SessionLoadingScreen size="form" />;

  return (
    <FindContactsContent
      nick={auth.state.user.nick}
      onSessionExpired={handleSessionExpired}
    />
  );
}

FindContactsScreen.displayName = "FindContactsScreen";

function FindContactsContent({
  nick,
  onSessionExpired,
}: {
  nick: string;
  onSessionExpired: (expired: boolean) => void;
}) {
  const t = useTranslations("app.findContacts");
  const search = useTranslations("app.search");
  const community = useTranslations("app.community");
  const common = useTranslations("common");
  const brand = getBrandName();
  const auth = useAuth();
  const hint = useInstallHint();
  const placement = useInstallHintPlacement();
  const [query, setQuery] = useState("");

  /** The stored session is dead: clear it and let the guard open login. */
  async function expireSession(): Promise<boolean> {
    onSessionExpired(true);
    const signedOut = await auth.signOut();
    if (!signedOut.ok) onSessionExpired(false);
    return signedOut.ok;
  }

  // CLE-153/П5.4: the counters of the section row come from the shared first
  // pages, so this subpage never reads a list of its own.
  const { pages } = useSectionPages(nick, function expireOnUnauthenticated() {
    void expireSession();
  });

  function openSearch() {
    const prepared = prepareUserSearchQuery(query);
    if (prepared === "") {
      router.push("/community/search");
      return;
    }
    router.push({ pathname: "/community/search", params: { q: prepared } });
  }

  const counts: CommunityCounts = {
    friends: pages.friends?.status === "ready" ? pages.friends.total : undefined,
    following: pages.following?.status === "ready" ? pages.following.total : undefined,
    followers: pages.followers?.status === "ready" ? pages.followers.total : undefined,
    requests: pages.requests?.status === "ready" ? pages.requests.incomingCount : undefined,
  };

  const pageTitle = community("pageTitle", { title: t("title"), brand });

  return (
    <Screen>
      <SafeArea>
        <Stack.Screen options={{ title: pageTitle }} />
        <PageScroll testID="find-contacts-page" keyboardShouldPersistTaps="handled">
          <PageContainer>
            <Column
              size="form"
              flexGrow={1}
              paddingHorizontal="$page-gutter medium:$page-gutter-lg"
              paddingTop="$page-gutter"
              gap="$2"
            >
              <Text kind="display-sm" tone="primary" textAlign="center">
                {common("brandName", { brand })}
              </Text>
              {/* D-51: the page title lives for the screen reader only. */}
              <View
                alignSelf="flex-start"
                outlineWidth={0}
                position="absolute"
                width={1}
                height={1}
                overflow="hidden"
                opacity={0}
                pointerEvents="none"
              >
                <Heading level={1}>{t("title")}</Heading>
              </View>
              <XStack justifyContent="flex-end" alignItems="center">
                <NotificationBell />
              </XStack>
              {/* «Найти знакомых» is a subpage of «Поиск»: the row marks that link
                  (CLE-153/П5.6). */}
              <CommunityNav active="search" counts={counts} />
              {placement === "card" && hint.visible ? (
                <InstallHint onClose={hint.dismiss} testID="install-hint" />
              ) : null}
              <YStack flexGrow={1} paddingTop="$2" paddingBottom="$section-gap" gap="$grid-gap">
                <Text tone="muted">{t("explain")}</Text>
                <SearchField
                  label={t("searchLabel")}
                  placeholder={t("searchLabel")}
                  value={query}
                  onChangeText={setQuery}
                  clearLabel={search("clear")}
                  testID="find-contacts-search"
                  input={{
                    autoCapitalize: "none",
                    autoCorrect: false,
                    returnKeyType: "search",
                    onSubmitEditing: openSearch,
                  }}
                />
                <Button label={t("searchAction")} onPress={openSearch} />
              </YStack>
              <SiteFooter />
            </Column>
          </PageContainer>
        </PageScroll>
      </SafeArea>
    </Screen>
  );
}

FindContactsContent.displayName = "FindContactsContent";
