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
import { router, Stack } from "expo-router";
import { useEffect, useRef, useState, type RefObject } from "react";
import { useTranslations } from "use-intl";
import { CommunityNav } from "@/community/community-nav";
import type { CommunitySession } from "@/community/community-session";
import { PersonItem } from "@/community/circle-list-views";
import { usePersonRowActions, type PersonRowToast } from "@/community/person-row-actions";
import { useSectionPages } from "@/community/section-pages";
import type { CommunityCounts } from "@/community/sections";
import { useContactsDiscovery } from "@/community/use-contacts-discovery";
import { getBrandName } from "@/config/env";
import { copyMyInviteLink } from "@/invite/copy-link";
import { contactsAvailable, openContactSettings } from "@/platform/contacts";
import { useAuth } from "@/session/auth-context";
import { prepareUserSearchQuery } from "@/search/search-query";
import { InstallHint, useInstallHint } from "@/ui/install-hint";
import { useInstallHintPlacement } from "@/ui/install-hint-placement";
import { NotificationBell } from "@/ui/notification-bell";
import { SessionErrorScreen } from "@/ui/session-error-screen";
import { SessionLoadingScreen } from "@/ui/session-loading-screen";
import { SiteFooter } from "@/ui/site-footer";
import { ToastHost } from "@/ui/toast";

/**
 * «Найти знакомых» в сообществе (Story 8.1). На телефоне здесь сверка
 * адресной книги, а поиск по нику и имени доступен на всех платформах.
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

  if (auth.state.status !== "ready" || !auth.community) return <SessionLoadingScreen size="form" />;

  return (
    <FindContactsContent
      key={auth.state.user.id}
      session={auth.community}
      nick={auth.state.user.nick}
      onSessionExpired={handleSessionExpired}
    />
  );
}

FindContactsScreen.displayName = "FindContactsScreen";

function FindContactsContent({
  session,
  nick,
  onSessionExpired,
}: {
  session: CommunitySession;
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
  const [toast, setToast] = useState<PersonRowToast | null>(null);
  const headingNode = useRef<FocusTarget | null>(null);
  const native = contactsAvailable();

  /** The stored session is dead: clear it and let the guard open login. */
  async function expireSession(): Promise<boolean> {
    onSessionExpired(true);
    const signedOut = await auth.signOut();
    if (!signedOut.ok) onSessionExpired(false);
    return signedOut.ok;
  }

  // Счётчики раздела берутся из общих первых страниц.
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

  function dismissToast() {
    setToast(null);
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
              size={native ? "content" : "form"}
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
                <Heading level={1}>{t("title")}</Heading>
              </View>
              <XStack justifyContent="flex-end" alignItems="center">
                <NotificationBell />
              </XStack>
              {/* «Найти знакомых» is a subpage of «Поиск»: the row marks that link
                  (CLE-153/П5.6). */}
              <CommunityNav active="search" counts={counts} />
              {!native && placement === "card" && hint.visible ? (
                <InstallHint onClose={hint.dismiss} testID="install-hint" />
              ) : null}
              <YStack flexGrow={1} paddingTop="$2" paddingBottom="$section-gap" gap="$grid-gap">
                {native ? (
                  <NativeContacts
                    session={session}
                    expireSession={expireSession}
                    headingNode={headingNode}
                    onToast={setToast}
                  />
                ) : <Text tone="muted">{t("explain")}</Text>}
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
                <Button label={t("searchAction")} onPress={openSearch} variant={native ? "outline" : "primary"} />
              </YStack>
              <SiteFooter />
            </Column>
          </PageContainer>
        </PageScroll>
        {toast ? <ToastHost message={toast.message} tone={toast.tone} onDismiss={dismissToast} /> : null}
      </SafeArea>
    </Screen>
  );
}

FindContactsContent.displayName = "FindContactsContent";

function NativeContacts({
  session,
  expireSession,
  headingNode,
  onToast,
}: {
  session: CommunitySession;
  expireSession: () => Promise<boolean>;
  headingNode: RefObject<FocusTarget | null>;
  onToast: (toast: PersonRowToast | null) => void;
}) {
  const t = useTranslations("app.findContacts");
  const invite = useTranslations("app.invite");
  const wishlist = useTranslations("app.myWishlist");
  const { phase, users, setUsers, canAskAgain, checkContacts } = useContactsDiscovery(session, expireSession);
  const rows = usePersonRowActions({ session, updateUsers: setUsers, expireSession, headingNode, onToast });
  const busy = phase === "checking" || phase === "syncing";
  const failure = phase === "syncError" || phase === "clearError" || phase === "rateLimited";

  function askAccess() {
    void checkContacts("request");
  }

  function refresh() {
    void checkContacts("refresh");
  }

  async function openSettings() {
    try {
      await openContactSettings();
    } catch {
      onToast({ message: t("settingsError"), tone: "error" });
    }
  }

  async function copyInvitation() {
    const result = await copyMyInviteLink();
    onToast({
      message: result === "copied" ? invite("copyDone") : wishlist("copyLinkFailed"),
      tone: result === "copied" ? "info" : "error",
    });
  }

  return (
    <YStack gap="$grid-gap">
      {busy ? <Text tone="muted" aria-live="polite">{t(phase)}</Text> : null}
      {phase === "ask" ? (
        <>
          <Text tone="muted">{t("accessExplain")}</Text>
          <Button label={t("allow")} onPress={askAccess} />
        </>
      ) : null}
      {phase === "denied" || phase === "clearError" ? (
        <>
          <Text tone="muted">{t("denied")}</Text>
          {canAskAgain ? <Button label={t("allow")} onPress={askAccess} /> : null}
          <Button label={t("settings")} variant={canAskAgain ? "outline" : "primary"} onPress={openSettings} />
        </>
      ) : null}
      {failure ? (
        <>
          <Text tone="destructive" role="alert">{t(phase)}</Text>
          <Button label={t("retry")} variant="outline" onPress={refresh} />
        </>
      ) : null}
      {users.length > 0 ? (
        <YStack role="list">
          {users.map(function person(user, index) {
            const chip = rows.rowChip(user, false);
            return (
              <PersonItem
                key={user.nick}
                card={user}
                chip={chip?.label}
                chipSize={chip?.size}
                menu={rows.menu(user, users)}
                onMenuNode={rows.registerMenuNode}
                divider={index > 0}
                testIDPrefix="contact"
              />
            );
          })}
        </YStack>
      ) : null}
      {phase === "ready" && users.length === 0 ? (
        <EmptyState
          title={t("emptyTitle")}
          body={t("emptyBody")}
          action={<Button label={wishlist("copyInviteLink")} onPress={copyInvitation} />}
        />
      ) : null}
      {phase === "ready" ? <Button label={t("refresh")} variant="outline" onPress={refresh} /> : null}
      {rows.dialogs}
    </YStack>
  );
}

NativeContacts.displayName = "NativeContacts";
