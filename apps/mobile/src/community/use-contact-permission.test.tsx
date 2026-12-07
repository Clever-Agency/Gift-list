// @vitest-environment happy-dom
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCommunitySession, type CommunitySession } from "./community-session";
import { useContactPermission } from "./use-contact-permission";
import RootLayout from "../../app/_layout";

const native = vi.hoisted(() => ({
  contactsAvailable: vi.fn(),
  getContactsAccess: vi.fn(),
  readContactPhones: vi.fn(),
}));
const api = vi.hoisted(() => ({ clearContactMatches: vi.fn(), matchContacts: vi.fn() }));
const foreground = vi.hoisted(() => ({ subscribeForeground: vi.fn() }));
const authApi = vi.hoisted(() => ({ apiRequest: vi.fn() }));

vi.mock("@/platform/contacts", () => native);
vi.mock("@/api/contacts", () => api);
vi.mock("@/app-version/foreground", () => foreground);
vi.mock("@/api/client", () => authApi);
vi.mock("expo-font", () => ({ useFonts: () => [true, null] }));
vi.mock("@expo-google-fonts/lora", () => ({ Lora_600SemiBold: 1 }));
vi.mock("@expo-google-fonts/manrope", () => ({ Manrope_400Regular: 1, Manrope_500Medium: 1, Manrope_600SemiBold: 1 }));
vi.mock("expo-splash-screen", () => ({ preventAutoHideAsync: async () => {}, hideAsync: async () => {} }));
vi.mock("expo-status-bar", () => ({ StatusBar: () => null }));
vi.mock("expo-localization", () => ({ getLocales: () => [{ languageTag: "ru" }] }));
vi.mock("expo-router", () => ({
  DarkTheme: { colors: {} },
  DefaultTheme: { colors: {} },
  ThemeProvider: function ThemeProvider({ children }: { children: ReactNode }) { return children; },
  Stack: function Stack() { return <div data-testid="non-contacts-route" />; },
  usePathname: () => "/",
}));
vi.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: function SafeAreaProvider({ children }: { children: ReactNode }) { return children; },
}));
vi.mock("@/app-version/app-version-gate", () => ({
  AppVersionGate: function AppVersionGate({ children }: { children: ReactNode }) { return children; },
}));
vi.mock("@/navigation/notification-badge-provider", () => ({
  NotificationBadgeProvider: function NotificationBadgeProvider({ children }: { children: ReactNode }) { return children; },
}));
vi.mock("@/navigation/invite-badge", () => ({
  InviteBadgeProvider: function InviteBadgeProvider({ children }: { children: ReactNode }) { return children; },
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function PermissionProbe({ session }: { session: CommunitySession | null }) {
  useContactPermission(session);
  return null;
}

let root: ReturnType<typeof createRoot>;
let container: HTMLDivElement;
const success = { ok: true, data: { users: [] } };

beforeEach(function prepare() {
  vi.resetAllMocks();
  native.contactsAvailable.mockReturnValue(true);
  foreground.subscribeForeground.mockReturnValue(function unsubscribe() {});
  container = document.createElement("div");
  root = createRoot(container);
});

afterEach(async function cleanup() {
  await act(async function unmount() { root.unmount(); });
  vi.useRealTimers();
});

describe("проверка разрешения вне экрана контактов", function outsideContacts() {
  it("RootStack очищает прежние совпадения при переходе с полного доступа на выбранные контакты", async function rootScopeNarrowing() {
    native.getContactsAccess.mockResolvedValueOnce("all").mockResolvedValueOnce("limited");
    authApi.apiRequest.mockResolvedValue({
      ok: true, data: { id: "owner", name: "Аня", nick: "anya", email: "a@example.test", timeZone: "UTC" },
    });
    api.clearContactMatches.mockResolvedValue(success);
    await act(async function mountRoot() { root.render(<RootLayout />); });
    expect(container.querySelector('[data-testid="non-contacts-route"]')).not.toBeNull();
    expect(api.clearContactMatches).not.toHaveBeenCalled();
    await act(async function resumeRoot() { await foreground.subscribeForeground.mock.lastCall?.[0](); });
    expect(api.clearContactMatches).toHaveBeenCalledOnce();
    expect(native.getContactsAccess.mock.calls).toEqual([[], []]);
    expect(native.readContactPhones).not.toHaveBeenCalled();
    expect(api.matchContacts).not.toHaveBeenCalled();
  });

  it("при запуске с отказом очищает совпадения, а при возвращении повторяет неудачную очистку", async function retryDenied() {
    native.getContactsAccess.mockResolvedValue("blocked");
    api.clearContactMatches.mockResolvedValueOnce({ ok: false, network: true }).mockResolvedValueOnce(success);
    await act(async function mount() { root.render(<PermissionProbe session={createCommunitySession()} />); });
    expect(api.clearContactMatches).toHaveBeenCalledOnce();
    await act(async function resume() { foreground.subscribeForeground.mock.lastCall?.[0](); });
    expect(api.clearContactMatches).toHaveBeenCalledTimes(2);
    expect(native.getContactsAccess.mock.calls).toEqual([[], []]);
    expect(native.readContactPhones).not.toHaveBeenCalled();
    expect(api.matchContacts).not.toHaveBeenCalled();
  });

  it("не очищает сервер, пока ОС ещё ни разу не спрашивала разрешение", async function undetermined() {
    native.getContactsAccess.mockResolvedValue("ask");
    await act(async function mount() { root.render(<PermissionProbe session={createCommunitySession()} />); });
    expect(native.getContactsAccess).toHaveBeenCalledOnce();
    expect(api.clearContactMatches).not.toHaveBeenCalled();
  });

  it("ограниченно повторяет неудачную очистку без возвращения из фона", async function retryByTimer() {
    vi.useFakeTimers();
    native.getContactsAccess.mockResolvedValue("blocked");
    api.clearContactMatches.mockResolvedValue({ ok: false, network: true });
    await act(async function mount() { root.render(<PermissionProbe session={createCommunitySession()} />); });
    expect(api.clearContactMatches).toHaveBeenCalledOnce();
    await act(async function waitForRetries() { await vi.advanceTimersByTimeAsync(120_000); });
    expect(api.clearContactMatches).toHaveBeenCalledTimes(4);
    expect(native.getContactsAccess.mock.calls).toEqual([[], [], [], []]);
    expect(native.readContactPhones).not.toHaveBeenCalled();
  });

  it("перед повтором очистки перечитывает разрешение и отменяет удаление после нового доступа", async function grantBeforeRetry() {
    vi.useFakeTimers();
    native.getContactsAccess.mockResolvedValueOnce("blocked").mockResolvedValueOnce("all");
    api.clearContactMatches.mockResolvedValue({ ok: false, network: true });
    await act(async function mount() { root.render(<PermissionProbe session={createCommunitySession()} />); });
    await act(async function waitForRetry() { await vi.advanceTimersByTimeAsync(60_000); });
    expect(native.getContactsAccess).toHaveBeenCalledTimes(2);
    expect(api.clearContactMatches).toHaveBeenCalledOnce();
  });

  it("очищает сервер без ожидания старой сверки, а после повторного разрешения ждёт очистку", async function revokeDuringMatch() {
    let finishOld: (result: typeof success) => void = () => {};
    let finishClear: (result: typeof success) => void = () => {};
    api.matchContacts.mockImplementationOnce(function delayedMatch() {
      return new Promise<typeof success>(function defer(resolve) { finishOld = resolve; });
    }).mockResolvedValueOnce(success);
    api.clearContactMatches.mockImplementationOnce(function delayedClear() {
      return new Promise<typeof success>(function defer(resolve) { finishClear = resolve; });
    });
    const session = createCommunitySession();
    session.observeAccess("all");
    const old = session.match(["+12025550100"], session.getPermissionRevision());
    await vi.waitFor(function sent() { expect(api.matchContacts).toHaveBeenCalledOnce(); });
    const firstGuard = api.matchContacts.mock.lastCall?.[1] as () => boolean;
    expect(firstGuard()).toBe(true);

    session.observeAccess("blocked");
    const clearing = session.clearRestrictedContacts();
    expect(api.clearContactMatches).toHaveBeenCalledOnce();
    expect(firstGuard()).toBe(false);

    session.observeAccess("all");
    const clearGuard = api.clearContactMatches.mock.lastCall?.[0] as () => boolean;
    expect(clearGuard()).toBe(false);
    const next = session.match(["+12025550101"], session.getPermissionRevision());
    await Promise.resolve();
    expect(api.matchContacts).toHaveBeenCalledOnce();
    finishClear(success);
    await clearing;
    await expect(next).resolves.toEqual(success);
    expect(api.matchContacts).toHaveBeenCalledTimes(2);
    finishOld(success);
    await expect(old).resolves.toBeNull();
    session.stop();
  });
});
