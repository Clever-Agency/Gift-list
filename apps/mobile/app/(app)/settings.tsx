import { authorMailto } from "@gift-list/contracts";
import * as Linking from "expo-linking";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl";
import { currentAppVersion } from "@/app-version/current-version";
import { getBrandName } from "@/config/env";
import { pressLink } from "@/navigation/link-press";
import { useAuth } from "@/session/auth-context";
import { signOutErrorMessage } from "@/session/form-issue";
import { SettingsMenu, type SettingsMenuItem } from "@/settings/settings-menu";
import { SettingsPage } from "@/settings/settings-page";
import { SessionErrorScreen } from "@/ui/session-error-screen";
import { SessionLoadingScreen } from "@/ui/session-loading-screen";
import { ToastHost } from "@/ui/toast";

/** One toast at a time; a saved notice is neutral, a failed save is destructive. */
type ToastState = { message: string; tone: "info" | "error" };

/**
 * «Настройки» — хаб из пяти пунктов (CLE-152/П4.5, D-72, `EXPERIENCE.md` →
 * Настройки): «Личные данные» `/settings/personal`, «Мои даты»
 * `/settings/dates`, «Параметры приложения» `/settings/app`, «Написать в
 * техподдержку» (`mailto:` с версией приложения в теме) и destructive
 * «Выйти». Профильных полей и подборок здесь нет: данные правятся на своей
 * странице, подборки живут на главной.
 *
 * The screen guards the session like the other `(app)` screens: an anonymous
 * visitor leaves for login with a return to these settings. Only the sign-out
 * request lives here; the account deletion moved to «Личные данные» with its
 * form, and the application switches moved to «Параметры приложения».
 */
export default function SettingsScreen() {
  const auth = useAuth();

  useEffect(function redirectAnonymous() {
    if (auth.state.status === "anonymous") {
      // The login screen owns the «Сессия закончилась» toast: it outlives this
      // screen. A plain sign-out has no reason to pass on.
      router.replace({ pathname: "/login", params: { next: "/settings" } });
    }
  }, [auth.state.status]);

  if (auth.state.status === "error") {
    return <SessionErrorScreen size="form" onRetry={auth.retry} />;
  }

  if (auth.state.status !== "ready") return <SessionLoadingScreen size="form" />;

  return <SettingsHub />;
}

SettingsScreen.displayName = "SettingsScreen";

/**
 * The five rows of the hub. The internal rows are real `<a href>` on the web
 * (`pressLink` keeps a plain left click in the SPA and lets Ctrl/Cmd/middle
 * click open a new tab); the support row opens the mail client with the app
 * version in the subject, and «Выйти» is the last destructive row.
 */
function SettingsHub() {
  const t = useTranslations("app");
  const common = useTranslations("common");
  const brand = getBrandName();
  const auth = useAuth();

  const [toast, setToast] = useState<ToastState | null>(null);
  // The account block takes one action at a time: a second press sends nothing.
  const [signingOut, setSigningOut] = useState(false);
  const signOutInFlight = useRef(false);

  function goBack() {
    // A direct link has no history behind it: fall back to the home screen.
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }

  function dismissToast() {
    setToast(null);
  }

  function showToast(message: string, tone: ToastState["tone"]) {
    setToast({ message, tone });
  }

  /**
   * «Написать в техподдержку» (`mailto:`): the subject names the app and its
   * build, so a report arrives with the version even when the person forgets to
   * write it. A missing version is not a guess: the subject then says just the
   * product. A missing mail client only rejects `openURL`, which is swallowed —
   * the row never breaks.
   */
  function openSupport() {
    const version = currentAppVersion();
    const subject =
      version === null
        ? t("settings.supportSubjectNoVersion", { brand })
        : t("settings.supportSubject", { brand, version });
    void Linking.openURL(authorMailto(subject)).catch(function ignoreOpenError() {});
  }

  /**
   * «Выйти»: `AuthContext` clears the session and the guard above opens login
   * with a return here. A failed request keeps the person on the screen and
   * reports the failure with the matching catalog sentence.
   */
  async function signOut() {
    if (signOutInFlight.current) return;
    signOutInFlight.current = true;
    setSigningOut(true);
    const result = await auth.signOut();
    signOutInFlight.current = false;
    setSigningOut(false);
    if (!result.ok) showToast(signOutErrorMessage(result, t("form.network"), common), "error");
  }

  function handleSignOut() {
    void signOut();
  }

  const items: SettingsMenuItem[] = [
    {
      key: "personal",
      label: t("settings.menu.personal"),
      href: "/settings/personal",
      onPress: pressLink("/settings/personal"),
    },
    {
      key: "dates",
      label: t("settings.menu.dates"),
      href: "/settings/dates",
      onPress: pressLink("/settings/dates"),
    },
    {
      key: "app",
      label: t("settings.menu.app"),
      href: "/settings/app",
      onPress: pressLink("/settings/app"),
    },
    {
      key: "support",
      label: t("settings.menu.support"),
      external: true,
      onPress: openSupport,
    },
    {
      key: "sign-out",
      label: t("settings.menu.signOut"),
      destructive: true,
      disabled: signingOut,
      onPress: handleSignOut,
    },
  ];

  return (
    <>
      <SettingsPage
        title={t("settings.title")}
        screenTitle={t("settings.pageTitle", { brand })}
        backLabel={t("settings.back")}
        onBack={goBack}
        testID="settings"
      >
        <SettingsMenu items={items} testID="settings-menu" />
      </SettingsPage>
      {toast ? (
        <ToastHost message={toast.message} tone={toast.tone} onDismiss={dismissToast} />
      ) : null}
    </>
  );
}

SettingsHub.displayName = "SettingsHub";
