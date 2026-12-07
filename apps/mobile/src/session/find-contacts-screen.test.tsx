// @vitest-environment happy-dom
import type { Me } from "@gift-list/contracts";
import { act, cloneElement, useEffect, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CommunitySession } from "@/community/community-session";
import { resetSectionPages } from "@/community/section-pages";
import { AuthProvider, useAuth } from "@/session/auth-context";
import { controls, settle, typeInto } from "@/test/dom";
import FindContactsScreen from "../../app/(app)/community/contacts";

const api = vi.hoisted(() => ({ apiRequest: vi.fn() }));
const circle = vi.hoisted(() => ({
  fetchFriends: vi.fn(),
  fetchInvites: vi.fn(),
  fetchSubscribers: vi.fn(),
  fetchSubscriptions: vi.fn(),
}));
const store = vi.hoisted(() => ({ clearSessionToken: vi.fn() }));
const navigation = vi.hoisted(() => ({
  replace: vi.fn(),
  push: vi.fn(),
  back: vi.fn(),
  canGoBack: vi.fn(),
}));
/** A JS width a test hands the screen instead of the one `clientWidth` reports. */
const dimensions = vi.hoisted(() => ({ width: null as number | null }));
const focus = vi.hoisted(() => ({ contacts: true }));
const contacts = vi.hoisted(() => ({
  contactsAvailable: vi.fn(),
  getContactsAccess: vi.fn(),
  readContactPhones: vi.fn(),
  openContactSettings: vi.fn(),
}));
const contactApi = vi.hoisted(() => ({ matchContacts: vi.fn(), clearContactMatches: vi.fn() }));
const invite = vi.hoisted(() => ({ copyMyInviteLink: vi.fn() }));
const foreground = vi.hoisted(() => ({ subscribeForeground: vi.fn() }));

vi.mock("@/api/client", () => api);
vi.mock("@/api/circle", () => circle);
vi.mock("@/api/contacts", () => contactApi);
vi.mock("@/platform/contacts", () => contacts);
vi.mock("@/invite/copy-link", () => invite);
vi.mock("@/app-version/foreground", () => foreground);
vi.mock("@/platform/session-token", () => store);
vi.mock("@/session/device-time-zone", () => ({ deviceTimeZone: () => "Europe/Minsk" }));
// The shared layers draw their close cross with `expo-symbols`, which loads a
// symbol font through the `expo` runtime; the icon is decorative here.
vi.mock("expo-symbols", async () => {
  const React = await import("react");
  return {
    SymbolView: function SymbolView() {
      return React.createElement("span", { "aria-hidden": true });
    },
  };
});
vi.mock("react-native", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-native")>();
  function useWindowDimensions() {
    const size = actual.useWindowDimensions();
    return dimensions.width === null ? size : { ...size, width: dimensions.width };
  }
  return { ...actual, useWindowDimensions };
});
vi.mock("expo-router", () => ({
  router: navigation,
  Stack: { Screen: () => null },
  useFocusEffect: function useFocusEffect(effect: () => void | (() => void)) {
    const focused = focus.contacts;
    useEffect(function applyFocus() {
      if (focused) return effect();
    }, [effect, focused]);
  },
  Link: function Link({
    href,
    asChild,
    children,
  }: {
    href: string;
    asChild?: boolean;
    children: ReactElement<Record<string, unknown>>;
  }) {
    if (!asChild) return <a href={href}>{children}</a>;
    return cloneElement(children, {
      href,
      onPress: function onPress() {
        navigation.push(href);
      },
    });
  },
}));
vi.mock("react-native-safe-area-context", async () => {
  const React = await import("react");
  return {
    SafeAreaView: ({ children }: { children?: React.ReactNode }) =>
      React.createElement("div", null, children),
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});
vi.mock("use-intl", async () => {
  const { readFileSync } = await import("node:fs");
  const { dirname, join } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const root = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
  function read(name: string): Record<string, unknown> {
    return JSON.parse(
      readFileSync(join(root, `packages/contracts/src/i18n/ru/${name}.json`), "utf8"),
    ) as Record<string, unknown>;
  }
  const catalogs = { app: read("app"), common: read("common") };

  function lookup(catalog: unknown, key: string): string {
    let node = catalog;
    for (const part of key.split(".")) {
      if (typeof node !== "object" || node == null || !(part in node)) return key;
      node = (node as Record<string, unknown>)[part];
    }
    return typeof node === "string" ? node : key;
  }

  function catalogFor(namespace: string): unknown {
    const [head, ...rest] = namespace.split(".");
    const base = head === "common" ? catalogs.common : catalogs.app;
    return rest.reduce<unknown>(
      (node, part) =>
        typeof node === "object" && node !== null
          ? (node as Record<string, unknown>)[part]
          : undefined,
      base,
    );
  }

  return {
    useTranslations:
      (namespace: string) => (key: string) => lookup(catalogFor(namespace), key),
    useLocale: () => "ru",
  };
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const user: Me = {
  id: "u1",
  email: "a@b.test",
  name: "Аня",
  nick: "anya",
  timeZone: "Europe/Minsk",
  hideFromSearch: false,
};

let root: Root;
let container: HTMLElement;

function signedIn() {
  api.apiRequest.mockResolvedValue({ ok: true, data: user });
}

function circlePage(total = 0) {
  return { ok: true, page: { items: [], total, nextCursor: null } };
}

function answers() {
  circle.fetchFriends.mockResolvedValue(circlePage());
  circle.fetchSubscriptions.mockResolvedValue(circlePage());
  circle.fetchSubscribers.mockResolvedValue(circlePage());
  circle.fetchInvites.mockResolvedValue({
    ok: true,
    invites: {
      incoming: { items: [], nextCursor: null, total: 0 },
      outgoing: { items: [], nextCursor: null, total: 0 },
      incomingCount: 0,
    },
  });
}

function text(): string {
  return document.body.textContent ?? "";
}

let activeSession: CommunitySession | null;

function ContactHarness({ visible }: { visible: boolean }) {
  const auth = useAuth();
  useEffect(function captureSession() { activeSession = auth.community; }, [auth.community]);
  return visible ? <FindContactsScreen /> : null;
}

async function mount(visible = true) {
  await act(async () => {
    root.render(
      <AuthProvider>
        <ContactHarness visible={visible} />
      </AuthProvider>,
    );
  });
  await settle(10);
}

async function press(label: string) {
  const target = controls(container).find((node) => (node.textContent ?? "").trim() === label);
  expect(target, `кнопка «${label}»`).toBeDefined();
  await act(async () => {
    target?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await settle(10);
}

beforeEach(() => {
  vi.resetAllMocks();
  resetSectionPages();
  dimensions.width = null;
  focus.contacts = true;
  contacts.contactsAvailable.mockReturnValue(false);
  activeSession = null;
  contactApi.clearContactMatches.mockResolvedValue({ ok: true, data: { users: [] } });
  foreground.subscribeForeground.mockReturnValue(function unsubscribe() {});
  window.localStorage.clear();
  navigation.canGoBack.mockReturnValue(false);
  answers();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllEnvs();
});

describe("«Найти знакомых» в браузере", () => {
  it("аноним уходит на вход с возвратом на этот экран", async () => {
    api.apiRequest.mockResolvedValue({ ok: false, code: "UNAUTHENTICATED", message: "" });
    await mount();

    expect(navigation.replace).toHaveBeenCalledWith({
      pathname: "/login",
      params: { next: "/community/contacts" },
    });
  });

  it("объясняет, что сверки контактов в браузере нет, и даёт поиск по нику", async () => {
    signedIn();
    await mount();

    expect(text()).toContain("Найти знакомых");
    expect(text()).toContain(
      "Сверка с контактами работает в приложении на телефоне. Здесь можно найти человека по нику или имени.",
    );
    expect(container.querySelector('[data-testid="find-contacts-search"]')).not.toBeNull();
    expect(contacts.getContactsAccess).not.toHaveBeenCalled();
    expect(contacts.readContactPhones).not.toHaveBeenCalled();
  });

  /**
   * CLE-153/П5.6: «Найти знакомых» — подстраница «Поиска», поэтому строка
   * разделов отмечает «Поиск» и показывает счётчики общих первых страниц.
   */
  it("несёт строку разделов со счётчиками, «Поиск» активен", async () => {
    circle.fetchFriends.mockResolvedValue(circlePage(2));
    circle.fetchSubscriptions.mockResolvedValue(circlePage(3));
    circle.fetchSubscribers.mockResolvedValue(circlePage(4));
    signedIn();
    await mount();

    const nav = container.querySelector('[data-testid="community-nav"]');
    expect(nav).not.toBeNull();
    expect(nav?.querySelector('a[href="/community/search"]')?.getAttribute("aria-current")).toBe(
      "page",
    );
    expect(nav?.textContent).toContain("Друзья(2)");
    expect(nav?.textContent).toContain("Я подписан(3)");
    expect(nav?.textContent).toContain("Мои подписчики(4)");
  });

  /** UX-DR11: below wide the hint is a card at the top of the screen. */
  it("на узком окне рисует подсказку установки вверху", async () => {
    dimensions.width = 360;
    signedIn();
    vi.stubEnv("EXPO_PUBLIC_ANDROID_STORE_URL", "https://play.google.com/store/apps/details?id=app.giftlist.mobile");
    vi.stubEnv("EXPO_PUBLIC_IOS_STORE_URL", "");
    vi.stubEnv("EXPO_PUBLIC_IOS_APP_PUBLISHED", "");
    await mount();

    const hint = container.querySelector<HTMLElement>('[data-testid="install-hint"]');
    const heading = container.querySelector<HTMLElement>('[role="heading"][aria-level="1"]');
    expect(hint).not.toBeNull();
    expect(heading).not.toBeNull();
    expect(
      (heading as HTMLElement).compareDocumentPosition(hint as HTMLElement) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).not.toBe(0);
  });

  it("на wide подсказки нет: там её место — правая колонка корневого экрана", async () => {
    dimensions.width = 1440;
    signedIn();
    vi.stubEnv("EXPO_PUBLIC_ANDROID_STORE_URL", "");
    vi.stubEnv("EXPO_PUBLIC_IOS_STORE_URL", "");
    vi.stubEnv("EXPO_PUBLIC_IOS_APP_PUBLISHED", "");
    await mount();

    expect(container.querySelector('[data-testid="install-hint"]')).toBeNull();
  });

  it("поиск по нику открывает существующий /community/search с запросом", async () => {
    signedIn();
    await mount();

    const field = container.querySelector<HTMLInputElement>('[data-testid="find-contacts-search"]');
    expect(field).not.toBeNull();
    await typeInto(field as HTMLInputElement, "@аня");
    await press("Искать");

    expect(navigation.push).toHaveBeenCalledWith({
      pathname: "/community/search",
      params: { q: "аня" },
    });
  });

  it("пустой запрос открывает /community/search без параметра", async () => {
    signedIn();
    await mount();

    await press("Искать");
    expect(navigation.push).toHaveBeenCalledWith("/community/search");
  });
});

describe("«Найти знакомых» на телефоне", function nativeContacts() {
  const phone = "+12025550100";
  const userCard = { displayName: "Лена", nick: "lena", relationship: "NONE", subscribed: false };

  beforeEach(function useNativeAdapter() {
    signedIn();
    contacts.contactsAvailable.mockReturnValue(true);
    contacts.readContactPhones.mockResolvedValue([phone]);
  });

  it("запрашивает разрешение только по кнопке и при частичном доступе показывает карточки найденных", async function limitedAccess() {
    contacts.getContactsAccess.mockResolvedValueOnce("ask").mockResolvedValueOnce("limited");
    contactApi.matchContacts.mockResolvedValue({ ok: true, data: { users: [userCard] } });
    await mount();
    expect(contacts.getContactsAccess).toHaveBeenCalledExactlyOnceWith(false);
    expect(contacts.readContactPhones).not.toHaveBeenCalled();

    await press("Разрешить доступ");
    expect(contacts.getContactsAccess).toHaveBeenLastCalledWith(true);
    expect(contactApi.matchContacts).toHaveBeenCalledWith([phone], expect.any(Function));
    expect(container.querySelector('a[href="/u/lena"]')?.textContent).toContain("Лена");
    const menu = container.querySelector<HTMLElement>('[data-testid="contact-menu-lena"]');
    expect(menu).not.toBeNull();
    await act(async function openMenu() { menu?.click(); });
    await settle(10);
    expect(text()).toContain("Позвать в друзья");
    expect(text()).toContain("Подписаться");
    expect(text()).not.toContain(phone);
  });

  it("оставляет поиск по нику и открывает настройки после отказа", async function denied() {
    contacts.getContactsAccess.mockResolvedValueOnce("ask").mockResolvedValueOnce("blocked");
    await mount();
    await press("Разрешить доступ");
    expect(contacts.readContactPhones).not.toHaveBeenCalled();
    expect(container.querySelector('[data-testid="find-contacts-search"]')).not.toBeNull();
    await press("Открыть настройки устройства");
    expect(contacts.openContactSettings).toHaveBeenCalledOnce();
  });

  it("в пустом результате предлагает скопировать ссылку-приглашение", async function emptyBook() {
    contacts.getContactsAccess.mockResolvedValue("all");
    contacts.readContactPhones.mockResolvedValue([]);
    invite.copyMyInviteLink.mockResolvedValue("copied");
    contactApi.matchContacts.mockResolvedValue({ ok: true, data: { users: [] } });
    await mount();
    expect(contactApi.matchContacts).toHaveBeenCalledWith([], expect.any(Function));
    await press("Скопировать ссылку-приглашение");
    expect(invite.copyMyInviteLink).toHaveBeenCalledOnce();
    expect(text()).toContain("Ссылка-приглашение скопирована");
  });

  it("при ошибках чтения и сети сохраняет карточки, а при отзыве разрешения очищает совпадения", async function revoked() {
    contacts.getContactsAccess
      .mockResolvedValueOnce("all").mockResolvedValueOnce("all").mockResolvedValueOnce("all")
      .mockResolvedValueOnce("blocked");
    contacts.readContactPhones.mockResolvedValueOnce([phone]).mockRejectedValueOnce(new Error("read failed"));
    contactApi.matchContacts.mockResolvedValueOnce({ ok: true, data: { users: [userCard] } })
      .mockResolvedValueOnce({ ok: false, network: true });
    await mount();
    await press("Обновить совпадения");
    expect(text()).toContain("Не получилось сверить контакты");
    expect(container.querySelector('a[href="/u/lena"]')).not.toBeNull();
    await press("Повторить");
    expect(text()).toContain("Не получилось сверить контакты");
    expect(container.querySelector('a[href="/u/lena"]')).not.toBeNull();
    await act(async function resume() {
      foreground.subscribeForeground.mock.lastCall?.[0]();
    });
    expect(contactApi.clearContactMatches).toHaveBeenCalledOnce();
    expect(container.querySelector('a[href="/u/lena"]')).toBeNull();
    expect(text()).toContain("Доступ к контактам не предоставлен.");
  });
  it("повторяет запрос разрешения при отказе, если это разрешает ОС", async function askAgain() {
    contacts.getContactsAccess.mockResolvedValueOnce("deniedCanAsk").mockResolvedValueOnce("all");
    contactApi.matchContacts.mockResolvedValue({ ok: true, data: { users: [userCard] } });
    await mount();
    expect(contactApi.clearContactMatches).toHaveBeenCalledOnce();
    await press("Разрешить доступ");
    expect(contacts.getContactsAccess).toHaveBeenLastCalledWith(true);
    expect(container.querySelector('a[href="/u/lena"]')).not.toBeNull();
  });

  it("перечитывает полную книгу при возврате и открывает недавний результат без повторной сверки", async function recoverCache() {
    contacts.getContactsAccess.mockResolvedValue("all");
    contactApi.matchContacts.mockResolvedValue({ ok: true, data: { users: [userCard] } });
    await mount();
    await act(async function resume() {
      foreground.subscribeForeground.mock.lastCall?.[0]();
    });
    expect(contacts.readContactPhones).toHaveBeenCalledTimes(2);
    expect(contactApi.matchContacts).toHaveBeenCalledOnce();
    await mount(false);
    await mount();
    expect(contacts.readContactPhones).toHaveBeenCalledTimes(3);
    expect(contactApi.matchContacts).toHaveBeenCalledOnce();
    expect(container.querySelector('a[href="/u/lena"]')).not.toBeNull();
  });

  it("закрытый другим экраном маршрут контактов не перечитывает книгу при возврате приложения", async function blurredRoute() {
    contacts.getContactsAccess.mockResolvedValue("all");
    contactApi.matchContacts.mockResolvedValue({ ok: true, data: { users: [userCard] } });
    await mount();
    const queuedForeground = foreground.subscribeForeground.mock.lastCall?.[0];
    focus.contacts = false;
    await mount();
    await act(async function resumeOtherScreen() { queuedForeground?.(); });
    expect(contacts.readContactPhones).toHaveBeenCalledOnce();
    expect(contactApi.matchContacts).toHaveBeenCalledOnce();
  });

  it("скрывает прежние карточки при сужении доступа и сверяет выбранные контакты после очистки", async function narrowedAccess() {
    const limitedPhone = "+12025550101";
    const cleared = { ok: true, data: { users: [] } };
    let finishClear: (result: typeof cleared) => void = () => {};
    contacts.getContactsAccess.mockResolvedValueOnce("all").mockResolvedValueOnce("limited");
    contacts.readContactPhones.mockResolvedValueOnce([phone, limitedPhone]).mockResolvedValueOnce([limitedPhone]);
    contactApi.matchContacts.mockResolvedValueOnce({ ok: true, data: { users: [userCard] } })
      .mockResolvedValueOnce(cleared);
    contactApi.clearContactMatches.mockImplementationOnce(function delayedClear() {
      return new Promise<typeof cleared>(function defer(resolve) { finishClear = resolve; });
    });
    await mount();
    expect(container.querySelector('a[href="/u/lena"]')).not.toBeNull();
    await act(async function resume() { foreground.subscribeForeground.mock.lastCall?.[0](); });
    expect(container.querySelector('a[href="/u/lena"]')).toBeNull();
    expect(contactApi.clearContactMatches).toHaveBeenCalledOnce();
    expect(contactApi.matchContacts).toHaveBeenCalledOnce();
    await act(async function matchLimited() { finishClear(cleared); });
    expect(contactApi.matchContacts).toHaveBeenLastCalledWith([limitedPhone], expect.any(Function));
  });

  it("поздняя сверка не возвращает строку после успешной блокировки", async function lateMatch() {
    contacts.getContactsAccess.mockResolvedValue("all");
    const result = { ok: true, data: { users: [userCard] } };
    let finishMatch: (value: typeof result) => void = () => {};
    contactApi.matchContacts.mockResolvedValueOnce(result)
      .mockImplementationOnce(function slowMatch() {
        return new Promise<typeof result>(function defer(resolve) { finishMatch = resolve; });
      });
    await mount();
    await press("Обновить совпадения");
    expect(contactApi.matchContacts).toHaveBeenCalledTimes(2);
    await act(async function blockWhileMatching() {
      activeSession?.record("lena", "blocked", function omitBlocked() { return null; });
      finishMatch(result);
    });
    expect(container.querySelector('a[href="/u/lena"]')).toBeNull();
    expect(text()).toContain("Знакомых пока не нашли");
  });

});
