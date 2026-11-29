import { type ProfileFields } from "@gift-list/contracts";
import {
  Column,
  Heading,
  PageContainer,
  PageScroll,
  SafeArea,
  Screen,
  Text,
  XStack,
  YStack,
} from "@gift-list/ui";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl";
import { getBrandName } from "@/config/env";
import { emailChangeLinkError } from "@/profile/email-change";
import { MyDatesSection } from "@/profile/my-dates";
import { AboutSection, PersonalDetails, useMyProfileFields } from "@/profile/personal-data";
import { profileRoute } from "@/profile/profile-route";
import { useAuth } from "@/session/auth-context";
import { signOutErrorMessage } from "@/session/form-issue";
import { paramValue } from "@/session/return-path";
import { NotificationBell } from "@/ui/notification-bell";
import { InstallHint, useInstallHint } from "@/ui/install-hint";
import { useInstallHintPlacement } from "@/ui/install-hint-placement";
import { ProfileMenu } from "@/ui/profile-menu";
import { SessionErrorScreen } from "@/ui/session-error-screen";
import { SessionLoadingScreen } from "@/ui/session-loading-screen";
import { SiteFooter } from "@/ui/site-footer";
import { ToastHost } from "@/ui/toast";

/** One toast at a time; a saved notice is neutral, a failed save is destructive. */
type ToastState = { message: string; tone: "info" | "error" };

/**
 * «Профиль» (CLE-129, D-59, AD-29): the tab is a data screen now, not a menu.
 * The avatar with initials, the name (editable), the nick (editable, moved here
 * from «Настройки») and the email (read-only) sit above the menu of the own
 * public profile, the settings, the support link and «Выйти».
 *
 * Birthday, gender, country, «Обо мне» and the friends switch are «О себе»
 * (T8.3) right below the nick. The email row is read-only until «Изменить»
 * opens the new-address field (T9.2, FR-56); the confirmation link returns to
 * `?emailChanged=1` / `?error=…`, and the screen shows the outcome and rereads
 * the session. The screen guards the session like «Настройки» (`next=/profile`),
 * so a direct anonymous visit lands on the login screen and comes back here.
 *
 * CLE-152/П4.5: the same identity and «О себе» blocks now live in
 * `@/profile/personal-data` — «Личные данные» `/settings/personal` shows them
 * too, and this tab stays until the `/profile` redirect of П4.6.
 */
export default function MyProfileScreen() {
  const auth = useAuth();
  const t = useTranslations("app");
  const nav = useTranslations("app.nav");
  const profile = useTranslations("app.profile");
  const common = useTranslations("common");
  const brand = getBrandName();
  const params = useLocalSearchParams<{
    emailChanged?: string | string[];
    error?: string | string[];
  }>();
  // UX-DR11: the browser hint sits at the top of «Профиль» below wide; on a wide
  // window its one place is the right column of a root screen, not this screen.
  const installHint = useInstallHint();
  const hintPlacement = useInstallHintPlacement();
  const [toast, setToast] = useState<ToastState | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  // One sign-out request at a time: the row is disabled while it is in flight.
  const [signingOut, setSigningOut] = useState(false);
  const inFlight = useRef(false);
  // The confirmation link hands its outcome in `?emailChanged=1` / `?error=…`;
  // the marker keeps a repeated render of the same query from repeating the toast.
  const emailReturnHandled = useRef<string | null>(null);

  // «О себе» is a second read on top of the session (`GET /api/v1/me/profile`):
  // the session answer has no profile fields (AD-29). The read is shared with
  // «Личные данные» (`@/profile/personal-data`).
  const profileData = useMyProfileFields(expireSession);

  function retryProfileFields() {
    profileData.retry();
  }

  function acceptProfileFields(fields: ProfileFields) {
    profileData.accept(fields);
  }

  useEffect(
    function redirectAnonymous() {
      if (auth.state.status === "anonymous") {
        // The login screen owns the «Сессия закончилась» toast: it outlives this
        // screen. A dead session says why; a plain sign-out does not.
        router.replace({
          pathname: "/login",
          params: sessionExpired
            ? { next: "/profile", reason: "session_expired" }
            : { next: "/profile" },
        });
      }
    },
    [auth.state.status, sessionExpired],
  );

  /**
   * The one-time outcome of the confirmation link (T9.1/T9.2, FR-56). Success
   * rereads the session, so the row shows the address Better Auth has just
   * committed; a stale or reused link says what to do next. The query is cleaned
   * at once, so a refresh or a back-navigation does not replay the notice.
   */
  useEffect(
    function applyEmailLinkResult() {
      const changed = paramValue(params.emailChanged);
      const linkError = paramValue(params.error);
      if (changed === undefined && linkError === undefined) {
        emailReturnHandled.current = null;
        return;
      }
      const marker = `${changed ?? ""}|${linkError ?? ""}`;
      if (emailReturnHandled.current === marker) return;
      emailReturnHandled.current = marker;
      // A stale link keeps the callback URL and only appends `?error=…`, so the
      // error wins over the success flag Better Auth sent with the callback.
      const confirmed = changed === "1" && linkError === undefined;
      setToast({
        message: confirmed
          ? profile("emailChange.changed")
          : emailChangeLinkError(linkError, profile),
        tone: confirmed ? "info" : "error",
      });
      router.setParams({ emailChanged: undefined, error: undefined });
      if (confirmed) auth.retry();
    },
    [params.emailChanged, params.error, auth, profile],
  );

  function showToast(message: string, tone: ToastState["tone"]) {
    setToast({ message, tone });
  }

  function dismissToast() {
    setToast(null);
  }

  /**
   * The shared session-expired path of the profile forms: clear the dead session
   * and let the guard above open login with the reason and a return here. A
   * failed sign-out leaves the screen mounted, so it is reported like any other
   * network failure.
   */
  async function expireSession() {
    setSessionExpired(true);
    const signedOut = await auth.signOut();
    if (!signedOut.ok) {
      setSessionExpired(false);
      showToast(signOutErrorMessage(signedOut, t("form.network"), common), "error");
    }
  }

  function openSettings() {
    router.push("/settings");
  }

  /** Story 10.1: «Подборки» is one of the profile rows (`DESIGN.md` → «Профиль»). */
  function openCollections() {
    router.push("/collections");
  }

  function openOwnProfile() {
    if (auth.state.status !== "ready") return;
    const route = profileRoute(auth.state.user.nick);
    if (route === null) return;
    router.push({ pathname: "/u/[nick]", params: { nick: route.nick } });
  }

  /**
   * «Выйти»: the session is cleared by `AuthContext`, then the guard above opens
   * the login screen with `next=/profile`. A failed request keeps the person here
   * and reports the failure with the matching catalog sentence.
   */
  async function signOut() {
    if (inFlight.current) return;
    inFlight.current = true;
    setSigningOut(true);
    const result = await auth.signOut();
    inFlight.current = false;
    setSigningOut(false);
    if (!result.ok) showToast(signOutErrorMessage(result, t("form.network"), common), "error");
  }

  function handleSignOut() {
    void signOut();
  }

  if (auth.state.status === "error") {
    return <SessionErrorScreen onRetry={auth.retry} />;
  }

  if (auth.state.status !== "ready") {
    return <SessionLoadingScreen />;
  }

  return (
    <Screen>
      {/* A tab root: the bottom bar holds the home indicator (spec 6.2). */}
      <SafeArea>
        <Stack.Screen options={{ title: profile("pageTitle", { brand }) }} />
        <PageScroll testID="profile-page" keyboardShouldPersistTaps="handled">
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
              <XStack justifyContent="space-between" alignItems="center">
                <Heading level={1}>{nav("profile")}</Heading>
                <NotificationBell />
              </XStack>
              {hintPlacement === "card" && installHint.visible ? (
                <InstallHint onClose={installHint.dismiss} testID="install-hint" />
              ) : null}
              <YStack
                flexGrow={1}
                paddingTop="$2"
                paddingBottom="$section-gap"
                gap="$section-gap"
              >
                <PersonalDetails
                  user={auth.state.user}
                  onToast={showToast}
                  onExpired={expireSession}
                />
                <AboutSection
                  status={profileData.status}
                  fields={profileData.fields}
                  onRetry={retryProfileFields}
                  onSaved={acceptProfileFields}
                  onToast={showToast}
                  onExpired={expireSession}
                />
                <MyDatesSection onToast={showToast} onExpired={expireSession} />
                <ProfileMenu
                  onOpenProfile={openOwnProfile}
                  onOpenCollections={openCollections}
                  onOpenSettings={openSettings}
                  onSignOut={handleSignOut}
                  signingOut={signingOut}
                />
              </YStack>
              <SiteFooter />
            </Column>
          </PageContainer>
        </PageScroll>
        {toast ? (
          <ToastHost message={toast.message} tone={toast.tone} onDismiss={dismissToast} />
        ) : null}
      </SafeArea>
    </Screen>
  );
}

MyProfileScreen.displayName = "MyProfileScreen";
