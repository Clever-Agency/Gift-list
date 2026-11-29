import { router } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslations } from "use-intl";
import { getBrandName } from "@/config/env";
import { MyDatesSection } from "@/profile/my-dates";
import { useAuth } from "@/session/auth-context";
import { signOutErrorMessage } from "@/session/form-issue";
import { SettingsPage } from "@/settings/settings-page";
import { SessionErrorScreen } from "@/ui/session-error-screen";
import { SessionLoadingScreen } from "@/ui/session-loading-screen";
import { ToastHost } from "@/ui/toast";

/** One toast at a time; a saved notice is neutral, a failed save is destructive. */
type ToastState = { message: string; tone: "info" | "error" };

/**
 * «Мои даты» `/settings/dates` (CLE-152/П4.5, D-72, Story 7.5): the owner's
 * personal dates moved out of the profile into their own settings page. The
 * block itself — the list, the create-edit form, the visibility switches and the
 * limit of ten — is `MyDatesSection`; this screen owns the route, the session
 * guard and the toasts.
 */
export default function SettingsDatesScreen() {
  const t = useTranslations("app");
  const common = useTranslations("common");
  const brand = getBrandName();
  const auth = useAuth();

  const [toast, setToast] = useState<ToastState | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(
    function redirectAnonymous() {
      if (auth.state.status === "anonymous") {
        router.replace({
          pathname: "/login",
          params: sessionExpired
            ? { next: "/settings/dates", reason: "session_expired" }
            : { next: "/settings/dates" },
        });
      }
    },
    [auth.state.status, sessionExpired],
  );

  function goBack() {
    // A direct link has no history behind it: fall back to the settings hub.
    if (router.canGoBack()) router.back();
    else router.replace("/settings");
  }

  function dismissToast() {
    setToast(null);
  }

  function showToast(message: string, tone: ToastState["tone"]) {
    setToast({ message, tone });
  }

  /**
   * The shared session-expired path: clear the dead session and let the guard
   * open login with the reason and a return here. A failed sign-out leaves the
   * screen mounted, so it is reported like any other network failure.
   */
  async function expireSession() {
    setSessionExpired(true);
    const signedOut = await auth.signOut();
    if (!signedOut.ok) {
      setSessionExpired(false);
      showToast(signOutErrorMessage(signedOut, t("form.network"), common), "error");
    }
  }

  if (auth.state.status === "error") {
    return <SessionErrorScreen size="form" onRetry={auth.retry} />;
  }

  if (auth.state.status !== "ready") return <SessionLoadingScreen size="form" />;

  return (
    <>
      <SettingsPage
        title={t("settings.dates.title")}
        screenTitle={t("settings.dates.pageTitle", { brand })}
        backLabel={t("settings.back")}
        onBack={goBack}
        testID="settings-dates"
      >
        <MyDatesSection onToast={showToast} onExpired={expireSession} heading={false} />
      </SettingsPage>
      {toast ? (
        <ToastHost message={toast.message} tone={toast.tone} onDismiss={dismissToast} />
      ) : null}
    </>
  );
}

SettingsDatesScreen.displayName = "SettingsDatesScreen";
