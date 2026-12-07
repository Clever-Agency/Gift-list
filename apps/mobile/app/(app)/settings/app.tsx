import { type BlockedCard } from "@gift-list/contracts";
import {
  Button,
  EmptyState,
  Heading,
  PersonRow,
  PersonRowSkeleton,
  Switch,
  Text,
  YStack,
} from "@gift-list/ui";
import { router } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "use-intl";
import { listBlocked, unblockUser } from "@/api/block";
import { changeTimeZone, updateHideFromSearch } from "@/api/me";
import { getBrandName } from "@/config/env";
import { useAuth } from "@/session/auth-context";
import {
  formIssue,
  mutationErrorMessage,
  signOutErrorMessage,
} from "@/session/form-issue";
import { SettingsPage } from "@/settings/settings-page";
import { useAppTheme } from "@/theme/app-theme";
import { NotificationSettings } from "@/ui/notification-settings";
import { OptionField } from "@/ui/option-field";
import { SessionErrorScreen } from "@/ui/session-error-screen";
import { SessionLoadingScreen } from "@/ui/session-loading-screen";
import { timeZoneOptions } from "@/ui/time-zone-options";
import { ToastHost } from "@/ui/toast";

/** One toast at a time; the saved notice is neutral, a failed save is destructive. */
type ToastState = { message: string; tone: "info" | "error" };

/**
 * «Параметры приложения» `/settings/app` (CLE-152/П4.5, D-72): the switches
 * that are about the app rather than the person — appearance, hiding from search, the
 * notification channels, the time zone and the blocked list. The account and the
 * profile data left this screen: «Выйти» is the last row of the hub, and the
 * fields live in «Личные данные».
 *
 * The screen guards the session like the rest of the `(app)` stack; the form
 * mounts only once `/me` answered, because the switch and the time zone start
 * from the session values.
 */
export default function SettingsAppScreen() {
  const auth = useAuth();
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(
    function redirectAnonymous() {
      if (auth.state.status === "anonymous") {
        router.replace({
          pathname: "/login",
          params: sessionExpired
            ? { next: "/settings/app", reason: "session_expired" }
            : { next: "/settings/app" },
        });
      }
    },
    [auth.state.status, sessionExpired],
  );

  function handleLeave(reason: "session_expired" | null) {
    setSessionExpired(reason === "session_expired");
  }

  if (auth.state.status === "error") {
    return <SessionErrorScreen size="form" onRetry={auth.retry} />;
  }

  if (auth.state.status !== "ready") return <SessionLoadingScreen size="form" />;

  return <AppSettingsForm user={auth.state.user} onLeave={handleLeave} />;
}

SettingsAppScreen.displayName = "SettingsAppScreen";

/**
 * The body of «Параметры приложения»: the search switch (saves at once), the
 * blocked list, the reminder channels and the time zone — the same blocks the
 * old `/settings` screen carried under the profile data.
 */
function AppSettingsForm({
  user,
  onLeave,
}: {
  user: { id: string; hideFromSearch: boolean };
  onLeave: (reason: "session_expired" | null) => void;
}) {
  const t = useTranslations("app");
  const common = useTranslations("common");
  const brand = getBrandName();
  const auth = useAuth();
  const { theme, setTheme } = useAppTheme();

  const [hideFromSearch, setHideFromSearch] = useState(user.hideFromSearch);
  const [hidePending, setHidePending] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  // The switch is disabled while its PATCH runs: one toggle, one request, and
  // the row never flips twice before the answer arrives.
  const hideInFlight = useRef(false);

  function goBack() {
    // A direct link has no history behind it: fall back to the settings hub.
    if (router.canGoBack()) router.back();
    else router.replace("/settings");
  }

  /**
   * The shared session-expired path of the screen: clear the dead session and let
   * the guard open login with the reason and a return to these settings. A failed
   * sign-out leaves the screen mounted, so it is reported like any other network
   * failure instead of silently pretending the session is gone.
   */
  async function expireSession() {
    onLeave("session_expired");
    const signedOut = await auth.signOut();
    if (!signedOut.ok) {
      onLeave(null);
      setToast({ message: signOutErrorMessage(signedOut, t("form.network"), common), tone: "error" });
    }
  }

  function dismissToast() {
    setToast(null);
  }

  function showToast(message: string, tone: ToastState["tone"]) {
    setToast({ message, tone });
  }

  function changeHideFromSearch(next: boolean) {
    void submitHideFromSearch(next);
  }

  function changeTheme(dark: boolean) {
    setTheme(dark ? "dark" : "light");
  }

  /**
   * Story 3.5 (FR-8): the flag saves at once, without a separate «Сохранить».
   * The row flips optimistically and is disabled until the answer; any failure
   * rolls it back to the server value, so the screen never disagrees with `/me`.
   */
  async function submitHideFromSearch(next: boolean) {
    if (hideInFlight.current) return;
    hideInFlight.current = true;
    setHideFromSearch(next);
    setHidePending(true);

    const result = await updateHideFromSearch(next);

    hideInFlight.current = false;
    setHidePending(false);

    if (result.ok) {
      setHideFromSearch(result.data.hideFromSearch);
      auth.updateUser(result.data);
      setToast({ message: t("settings.hideFromSearchSaved"), tone: "info" });
      return;
    }

    setHideFromSearch(!next);
    if ("network" in result) {
      setToast({ message: t("form.network"), tone: "error" });
      return;
    }
    if ("invalid" in result) {
      setToast({ message: common("errors.generic"), tone: "error" });
      return;
    }
    if (result.code === "UNAUTHENTICATED") {
      // The one session-expired path of the screen; «Личные данные» has the same one.
      await expireSession();
      return;
    }
    const issue = formIssue(result, t, common, "register");
    setToast({ message: issue.text, tone: "error" });
  }

  return (
    <>
      <SettingsPage
        title={t("settings.app.title")}
        screenTitle={t("settings.app.pageTitle", { brand })}
        backLabel={t("settings.back")}
        onBack={goBack}
        testID="settings-app"
      >
        <YStack gap="$grid-gap">
        <Switch
          label={t("settings.app.darkTheme")}
          checked={theme === "dark"}
          onChange={changeTheme}
          testID="dark-theme"
        />
        {/* Story 3.5: the search visibility switch saves at once; the hint stays
            in the catalog. */}
        <Switch
          label={t("settings.hideFromSearch")}
          hint={t("settings.hideFromSearchHint")}
          checked={hideFromSearch}
          disabled={hidePending}
          onChange={changeHideFromSearch}
          testID="hide-from-search"
        />
        {/* Story 4.5: «Заблокированные» — the only way back from a block
            (`EXPERIENCE.md` → Block); the friendship and the subscriptions
            are not restored by it. */}
        <BlockedSection onToast={showToast} onExpired={expireSession} />
        <NotificationSettings key={user.id} onToast={showToast} />
        {/* Story 7.2 (FR-37): the reminders and the reservation deadline are
            counted in the user's own zone. */}
        <TimeZoneSection key={`${user.id}-zone`} onToast={showToast} onExpired={expireSession} />
        </YStack>
      </SettingsPage>
      {toast ? (
        <ToastHost message={toast.message} tone={toast.tone} onDismiss={dismissToast} />
      ) : null}
    </>
  );
}

AppSettingsForm.displayName = "AppSettingsForm";

/**
 * «Параметры приложения» → «Часовой пояс» (Story 7.2, FR-37). The row shows the
 * stored IANA zone and its current offset; the shared picker with search chooses
 * another one. An explicit choice overwrites the stored zone (`PATCH`), unlike
 * the device report of Story 1.8. The session user takes the saved value, so the
 * screens that format dates pick it up without a reload.
 */
function TimeZoneSection({
  onToast,
  onExpired,
}: {
  onToast: (message: string, tone: ToastState["tone"]) => void;
  onExpired: () => Promise<void>;
}) {
  const zone = useTranslations("app.settings.timeZone");
  const app = useTranslations("app");
  const common = useTranslations("common");
  const auth = useAuth();
  const inFlight = useRef(false);
  const user = auth.state.status === "ready" ? auth.state.user : null;
  const current = user?.timeZone ?? "UTC";
  const options = useMemo(
    function readZones() {
      return timeZoneOptions(user?.timeZone ?? null);
    },
    [user?.timeZone],
  );

  async function chooseTimeZone(next: string | null) {
    if (next === null || next === current || inFlight.current || user === null) return;
    inFlight.current = true;
    const result = await changeTimeZone(next);
    inFlight.current = false;

    if (result.ok) {
      auth.setUser({ ...user, timeZone: result.timeZone });
      onToast(zone("saved"), "info");
      return;
    }
    if ("network" in result) {
      onToast(app("form.network"), "error");
      return;
    }
    if ("invalid" in result) {
      onToast(common("errors.generic"), "error");
      return;
    }
    if (result.code === "UNAUTHENTICATED") {
      await onExpired();
      return;
    }
    onToast(zone("error"), "error");
  }

  return (
    <YStack gap="$grid-gap" paddingTop="$section-gap" testID="time-zone-section">
      <Heading level={2}>{zone("title")}</Heading>
      <OptionField
        label={zone("label")}
        value={current}
        options={options}
        onChange={function storeTimeZone(next) {
          void chooseTimeZone(next);
        }}
        search={{
          label: zone("search"),
          placeholder: zone("searchPlaceholder"),
          clearLabel: zone("searchClear"),
          empty: zone("empty"),
        }}
        testID="settings-time-zone"
      />
    </YStack>
  );
}

TimeZoneSection.displayName = "TimeZoneSection";

/** The list of my own blocks: the first page, an optional next one and one row per person. */
type BlockedState =
  | { status: "loading" }
  | { status: "error"; network: boolean }
  | { status: "ready"; items: BlockedCard[]; cursor: string | null; more: boolean };

/**
 * «Параметры приложения» → «Заблокированные» (Story 4.5, EXPERIENCE.md → Block):
 * the name, the @nick and one «Разблокировать» per row, no confirm — the block
 * removed the friendship and the subscriptions for good, and an unblock only
 * removes the viewer's own row. The row leaves the list before the answer
 * (optimistic) and comes back with the toast if the request failed. The list
 * reads `/me/blocks`, where only the viewer's own blocks are; the reverse block
 * is never shown.
 */
function BlockedSection({
  onToast,
  onExpired,
}: {
  onToast: (message: string, tone: "info" | "error") => void;
  onExpired: () => Promise<void>;
}) {
  const settings = useTranslations("app.settings");
  const profile = useTranslations("app.profile");
  const common = useTranslations("common");
  const [state, setState] = useState<BlockedState>({ status: "loading" });
  const [busy, setBusy] = useState<string | null>(null);
  // The whole section takes one request at a time: a second press in the same
  // frame must not send a second read or unblock.
  const inFlight = useRef(false);
  // A late answer of an older read must not replace the newer list.
  const request = useRef(0);

  useEffect(function loadOnMount() {
    void load(++request.current);
    // The mount read is the first page; retry and «Показать ещё» own the others.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function load(id: number) {
    const result = await listBlocked();
    if (id !== request.current) return;

    if (result.ok) {
      setState({
        status: "ready",
        items: result.page.items,
        cursor: result.page.nextCursor,
        more: false,
      });
      return;
    }
    if ("code" in result && result.code === "UNAUTHENTICATED") {
      await onExpired();
      return;
    }
    setState({ status: "error", network: "network" in result });
  }

  function retry() {
    setState({ status: "loading" });
    void load(++request.current);
  }

  /** The next page appends to the list; the server owns the order and the cursor. */
  async function showMore() {
    if (
      inFlight.current ||
      state.status !== "ready" ||
      state.cursor === null ||
      state.more
    ) {
      return;
    }
    const cursor = state.cursor;
    inFlight.current = true;
    setState({ ...state, more: true });

    const result = await listBlocked(cursor);

    inFlight.current = false;
    if (result.ok) {
      const page = result.page;
      setState(function append(current) {
        if (current.status !== "ready") return current;
        const seen = new Set(current.items.map((item) => item.nick));
        return {
          status: "ready",
          items: [...current.items, ...page.items.filter((item) => !seen.has(item.nick))],
          cursor: page.nextCursor,
          more: false,
        };
      });
      return;
    }

    setState(function stopMore(current) {
      return current.status === "ready" ? { ...current, more: false } : current;
    });
    if ("code" in result && result.code === "UNAUTHENTICATED") {
      await onExpired();
      return;
    }
    onToast(
      "network" in result ? settings("loadError") : settings("blocked.loadErrorGeneric"),
      "error",
    );
  }

  /**
   * The row goes at once; `UNBLOCKED` and the idempotent `NOT_BLOCKED` are both
   * successes. A failure puts the whole previous list back, not just the row.
   */
  async function unblock(card: BlockedCard) {
    if (inFlight.current || state.status !== "ready") return;
    inFlight.current = true;
    setBusy(card.nick);
    const snapshot = state;
    setState({
      ...state,
      items: state.items.filter((item) => item.nick !== card.nick),
    });

    const result = await unblockUser(card.nick);

    inFlight.current = false;
    setBusy(null);

    if (result.ok) {
      onToast(settings("blocked.unblocked", { name: card.displayName }), "info");
      return;
    }

    setState(snapshot);
    if ("network" in result) {
      onToast(profile("relationship.network"), "error");
      return;
    }
    if ("invalid" in result) {
      onToast(common("errors.generic"), "error");
      return;
    }
    if (result.code === "UNAUTHENTICATED") {
      await onExpired();
      return;
    }
    if (result.code === "NOT_FOUND") {
      onToast(common("errors.code.NOT_FOUND"), "error");
      return;
    }
    onToast(mutationErrorMessage(result, common), "error");
  }

  return (
    // The section rhythm is `DESIGN.md` → Layout → section-gap; the head is
    // `heading`, the same role the other section titles of the app use.
    <YStack gap="$grid-gap" paddingTop="$section-gap" testID="blocked-section">
      <Heading level={2}>{settings("blocked.title")}</Heading>
      {state.status === "loading" ? (
        <YStack role="status" aria-busy aria-label={common("loading")} gap="$grid-gap">
          {[0, 1].map(function skeletonKey(key) {
            return <PersonRowSkeleton key={key} testID="blocked-row-skeleton" />;
          })}
        </YStack>
      ) : state.status === "error" ? (
        <YStack gap="$grid-gap">
          <Text tone="muted">
            {state.network ? settings("loadError") : settings("blocked.loadErrorGeneric")}
          </Text>
          <Button variant="secondary" label={settings("blocked.retry")} onPress={retry} />
        </YStack>
      ) : state.items.length === 0 ? (
        <EmptyState title={settings("blocked.empty")} />
      ) : (
        <>
          <YStack role="list" gap="$2">
            {state.items.map(function renderBlocked(card) {
              return (
                <YStack key={card.nick} role="listitem">
                  <PersonRow
                    displayName={card.displayName}
                    nick={card.nick}
                    actions={
                      <Button
                        variant="ghost"
                        label={settings("blocked.unblock")}
                        ariaLabel={settings("blocked.unblockLabel", { name: card.displayName })}
                        disabled={busy !== null && busy !== card.nick}
                        busy={busy === card.nick}
                        onPress={function askUnblock() {
                          void unblock(card);
                        }}
                        testID={`unblock-${card.nick}`}
                      />
                    }
                    testID={`blocked-row-${card.nick}`}
                  />
                </YStack>
              );
            })}
          </YStack>
          {state.cursor === null ? null : (
            <Button
              variant="secondary"
              label={settings("blocked.showMore")}
              busy={state.more}
              onPress={function more() {
                void showMore();
              }}
              testID="blocked-more"
            />
          )}
        </>
      )}
    </YStack>
  );
}

BlockedSection.displayName = "BlockedSection";
