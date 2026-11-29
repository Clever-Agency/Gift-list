import { Button, YStack } from "@gift-list/ui";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl";
import { deleteAccount } from "@/api/me";
import { getBrandName } from "@/config/env";
import { emailChangeLinkError } from "@/profile/email-change";
import { AboutSection, PersonalDetails, useMyProfileFields } from "@/profile/personal-data";
import { useAuth } from "@/session/auth-context";
import { signOutErrorMessage } from "@/session/form-issue";
import { paramValue } from "@/session/return-path";
import { SettingsPage } from "@/settings/settings-page";
import { ConfirmDialog } from "@/ui/confirm-dialog";
import { SessionErrorScreen } from "@/ui/session-error-screen";
import { SessionLoadingScreen } from "@/ui/session-loading-screen";
import { ToastHost } from "@/ui/toast";

/** One toast at a time; a saved notice is neutral, a failed save is destructive. */
type ToastState = { message: string; tone: "info" | "error" };

/**
 * Why the screen is about to leave for login. The guard owns the move; login
 * reads the reason from `?reason=` and shows its own toast. `account_deleted`
 * is the one reason without a return path: there is no account to come back to.
 */
type LeaveReason = "session_expired" | "account_deleted";

/**
 * «Личные данные» `/settings/personal` (CLE-152/П4.5, D-72): the identity block
 * (avatar, name, nick, email), «О себе» (birthday, gender, country, «Обо мне»,
 * «Кто видит мои данные») and, at the bottom, the destructive «Удалить
 * аккаунт». This page replaces the old `/profile` form; the tab stays until the
 * `/profile` redirect of П4.6.
 *
 * The screen guards the session like the hub. The form blocks come from
 * `@/profile/personal-data`: the profile tab renders the same ones, so the rules
 * of name, nick, email and «О себе» have one home. The email confirmation link
 * returns to `?emailChanged=1` / `?error=…` (FR-56) — the query is read here
 * too, because `EMAIL_CHANGE_CALLBACK_URL` points at this page from П4.6 on.
 */
export default function SettingsPersonalScreen() {
  const t = useTranslations("app");
  const profile = useTranslations("app.profile");
  const common = useTranslations("common");
  const auth = useAuth();
  const brand = getBrandName();
  const params = useLocalSearchParams<{
    emailChanged?: string | string[];
    error?: string | string[];
  }>();

  const [leaveReason, setLeaveReason] = useState<LeaveReason | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const accountInFlight = useRef(false);
  // The confirmation link hands its outcome in `?emailChanged=1` / `?error=…`;
  // the marker keeps a repeated render of the same query from repeating the toast.
  const emailReturnHandled = useRef<string | null>(null);

  const profileData = useMyProfileFields(expireSession);

  useEffect(
    function redirectAnonymous() {
      if (auth.state.status === "anonymous") {
        if (leaveReason === "account_deleted") {
          router.replace({ pathname: "/login", params: { reason: leaveReason } });
          return;
        }
        router.replace({
          pathname: "/login",
          params:
            leaveReason === "session_expired"
              ? { next: "/settings/personal", reason: leaveReason }
              : { next: "/settings/personal" },
        });
      }
    },
    [auth.state.status, leaveReason],
  );

  /**
   * The one-time outcome of the email confirmation link (T9.1/T9.2, FR-56).
   * Success rereads the session, so the row shows the address Better Auth has
   * just committed; a stale or reused link says what to do next. The query is
   * cleaned at once, so a refresh or a back-navigation does not replay the notice.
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

  function acceptProfileFields(fields: Parameters<typeof profileData.accept>[0]) {
    profileData.accept(fields);
  }

  /**
   * The shared session-expired path of the form: clear the dead session and let
   * the guard open login with the reason and a return here. A failed sign-out
   * leaves the screen mounted, so it is reported like any other network failure.
   */
  async function expireSession() {
    setLeaveReason("session_expired");
    const signedOut = await auth.signOut();
    if (!signedOut.ok) {
      setLeaveReason(null);
      setToast({ message: signOutErrorMessage(signedOut, t("form.network"), common), tone: "error" });
    }
  }

  function askDeleteAccount() {
    if (accountInFlight.current) return;
    setDeleteOpen(true);
  }

  function cancelDeleteAccount() {
    if (deleting) return;
    setDeleteOpen(false);
  }

  /**
   * Story 6.3 (FR-51, AD-20, D-33): one press runs one deletion. The client has
   * already dropped the token on success, so the screen only turns the app
   * anonymous; the guard opens login with «Аккаунт удалён». A failure keeps the
   * account and the screen as they were: `busy` is retryable, a network error
   * proves nothing.
   */
  async function confirmDeleteAccount() {
    if (accountInFlight.current) return;
    accountInFlight.current = true;
    setDeleting(true);

    const result = await deleteAccount();

    accountInFlight.current = false;
    setDeleting(false);
    setDeleteOpen(false);

    if (result.ok) {
      setLeaveReason("account_deleted");
      await auth.signOutLocally();
      return;
    }
    if ("network" in result) {
      showToast(t("form.network"), "error");
      return;
    }
    if ("invalid" in result) {
      showToast(common("errors.generic"), "error");
      return;
    }
    if (result.code === "UNAUTHENTICATED") {
      await expireSession();
      return;
    }
    showToast(t("settings.account.deleteError"), "error");
  }

  if (auth.state.status === "error") {
    return <SessionErrorScreen size="form" onRetry={auth.retry} />;
  }

  if (auth.state.status !== "ready") return <SessionLoadingScreen size="form" />;

  return (
    <>
      <SettingsPage
        title={t("settings.personal.title")}
        screenTitle={t("settings.personal.pageTitle", { brand })}
        backLabel={t("settings.back")}
        onBack={goBack}
        testID="settings-personal"
      >
        <YStack gap="$section-gap">
          <PersonalDetails
            user={auth.state.user}
            onToast={showToast}
            onExpired={expireSession}
          />
          <AboutSection
            status={profileData.status}
            fields={profileData.fields}
            onRetry={profileData.retry}
            onSaved={acceptProfileFields}
            onToast={showToast}
            onExpired={expireSession}
          />
          {/* D-72: the account leaves its data behind — the one destructive action
              of the page sits at the bottom, after the forms. */}
          <Button
            variant="destructive"
            label={t("settings.account.delete")}
            onPress={askDeleteAccount}
            disabled={deleting}
            testID="settings-delete-account"
          />
        </YStack>
      </SettingsPage>
      <ConfirmDialog
        variant="confirm"
        visible={deleteOpen}
        title={t("settings.account.deleteTitle", { name: auth.state.user.name })}
        body={t("settings.account.deleteBody")}
        confirmLabel={
          deleting ? t("settings.account.deleteBusy") : t("settings.account.deleteConfirm")
        }
        cancelLabel={t("settings.account.deleteCancel")}
        busy={deleting}
        onConfirm={function confirmDelete() {
          void confirmDeleteAccount();
        }}
        onCancel={cancelDeleteAccount}
        onClosed={function deleteClosed() {
          setDeleting(false);
        }}
      />
      {toast ? (
        <ToastHost message={toast.message} tone={toast.tone} onDismiss={dismissToast} />
      ) : null}
    </>
  );
}

SettingsPersonalScreen.displayName = "SettingsPersonalScreen";
