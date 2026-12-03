// @vitest-environment happy-dom
import { PRODUCT_NAME, type CircleCard, type Me, type UserSearchCard } from "@gift-list/contracts";
import { act, cloneElement, useEffect, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetSectionPages } from "@/community/section-pages";
import { AuthProvider } from "@/session/auth-context";
import { paintedValue } from "@/test/tamagui-css";
import SearchScreen from "../../app/(app)/community/search";

const api = vi.hoisted(() => ({ apiRequest: vi.fn() }));
const circle = vi.hoisted(() => ({
  fetchFriends: vi.fn(),
  fetchInvites: vi.fn(),
  fetchSubscribers: vi.fn(),
  fetchSubscriptions: vi.fn(),
  cancelFriendInvite: vi.fn(),
  removeFriend: vi.fn(),
}));
const search = vi.hoisted(() => ({ searchUsers: vi.fn() }));
const block = vi.hoisted(() => ({ blockUser: vi.fn() }));
const store = vi.hoisted(() => ({ clearSessionToken: vi.fn() }));
const zone = vi.hoisted(() => ({ deviceTimeZone: vi.fn() }));
const navigation = vi.hoisted(() => ({
  replace: vi.fn(),
  push: vi.fn(),
  back: vi.fn(),
  canGoBack: vi.fn(),
}));
/** The route params of the mounted screen: `/community/friends` links here with `?q=`. */
const route = vi.hoisted(() => ({ params: {} as { q?: string | string[] } }));
const links = vi.hoisted(function createLinks() {
  return { pressed: [] as string[] };
});

vi.mock("@/api/client", () => api);
vi.mock("@/api/circle", () => circle);
vi.mock("@/api/search", () => search);
vi.mock("@/api/block", () => block);
vi.mock("@/platform/session-token", () => store);
vi.mock("@/session/device-time-zone", () => zone);
// The confirm dialog draws its close cross with `expo-symbols`, which loads a
// symbol font at runtime; the icon is decorative here.
vi.mock("expo-symbols", async () => {
  const React = await import("react");
  return {
    SymbolView: function SymbolView() {
      return React.createElement("span", { "aria-hidden": true });
    },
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

  function lookup(catalog: unknown, key: string, values?: Record<string, unknown>): string {
    let node = catalog;
    for (const part of key.split(".")) {
      if (typeof node !== "object" || node == null || !(part in node)) return key;
      node = (node as Record<string, unknown>)[part];
    }
    if (typeof node !== "string") return key;
    return node.replace(/\{(\w+)\}/g, (_, name: string) => String(values?.[name] ?? ""));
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
      (namespace: string) => (key: string, values?: Record<string, unknown>) =>
        lookup(catalogFor(namespace), key, values),
    useLocale: () => "ru",
  };
});
vi.mock("expo-router", () => ({
  router: navigation,
  Stack: { Screen: () => null },
  useFocusEffect: function useFocusEffect(effect: () => void | (() => void)) {
    useEffect(effect, [effect]);
  },
  // No `q` by default: a plain entry to `/community/search` starts with an empty field.
  useLocalSearchParams: () => route.params,
  // An honest `asChild`: the router's Link puts `href` and `onPress` onto its
  // only child and draws nothing of its own (a second element would give two
  // links, and the row itself draws the anchor).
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
        links.pressed.push(href);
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

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const user: Me = {
  id: "u1",
  email: "a@b.test",
  name: "Аня",
  nick: "anya",
  timeZone: "Europe/Minsk",
  hideFromSearch: false,
};

const alena: UserSearchCard = { displayName: "Алёна", nick: "alena", relationship: "NONE" };
const ivan: UserSearchCard = { displayName: "Иван", nick: "ivan", relationship: "OUTGOING_PENDING" };
const friend: UserSearchCard = { displayName: "Фёдор", nick: "fedor", relationship: "FRIENDS" };
const inviter: UserSearchCard = { displayName: "Глеб", nick: "gleb", relationship: "INCOMING_PENDING" };
const ownCard: UserSearchCard = { displayName: "Аня", nick: "anya", relationship: "NONE" };

let root: Root;
let container: HTMLElement;

function signedIn(account: Me = user) {
  api.apiRequest.mockImplementation((path: string) =>
    Promise.resolve(
      path === "/api/v1/me" ? { ok: true, data: account } : { ok: true, data: { signedOut: true } },
    ),
  );
}

/** The session read, plus the answers of the invite paths a test exercises. */
function signedInWith(table: Record<string, unknown>, account: Me = user) {
  api.apiRequest.mockImplementation((path: string) =>
    Promise.resolve(
      path === "/api/v1/me"
        ? { ok: true, data: account }
        : (table[path] ?? { ok: true, data: { signedOut: true } }),
    ),
  );
}

function actionCalls(path: string): unknown[][] {
  return api.apiRequest.mock.calls.filter(([called]) => called === path);
}

/** One circle page of the section store; search itself has no list to page. */
function circlePage(items: CircleCard[] = [], total = items.length) {
  return { ok: true, page: { items, total, nextCursor: null } };
}

function invitesPage(incoming: CircleCard[] = [], outgoing: CircleCard[] = []) {
  return {
    ok: true,
    invites: {
      incoming: { items: incoming, nextCursor: null, total: incoming.length },
      outgoing: { items: outgoing, nextCursor: null, total: outgoing.length },
      incomingCount: incoming.length,
    },
  };
}

/** The four first pages of the section, empty unless a test says otherwise. */
function answers() {
  circle.fetchFriends.mockResolvedValue(circlePage());
  circle.fetchSubscriptions.mockResolvedValue(circlePage());
  circle.fetchSubscribers.mockResolvedValue(circlePage());
  circle.fetchInvites.mockResolvedValue(invitesPage());
}

function testId(id: string): HTMLElement | null {
  return container.querySelector<HTMLElement>(`[data-testid="${id}"]`);
}

function text(): string {
  return container.textContent ?? "";
}

function input(): HTMLInputElement {
  const field = container.querySelector<HTMLInputElement>('[data-testid="search-input"]');
  expect(field, "поле поиска").not.toBeNull();
  return field as HTMLInputElement;
}

/** Controlled input: set the value past React's tracker, then let React see the `input` event. */
async function type(value: string) {
  const field = input();
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

/** The debounce and the request it starts. */
async function settle(ms = 300) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

function button(label: string): HTMLElement | undefined {
  return Array.from(
    container.querySelectorAll<HTMLElement>('button, [role="button"]'),
  ).find((node) => (node.textContent ?? "").includes(label));
}

function press(label: string) {
  const target = button(label);
  expect(target, `кнопка «${label}»`).not.toBeUndefined();
  return target as HTMLElement;
}

async function pressLabel(label: string) {
  const target = press(label);
  await act(async () => {
    target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

/** An icon-only control: its accessible name is the only text it has. */
async function pressAria(label: string) {
  const target = container.querySelector<HTMLElement>(`[aria-label="${label}"]`);
  expect(target, `кнопка «${label}»`).not.toBeNull();
  await act(async () => {
    target?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

/** The ⋮ trigger of a row by its accessible name «Действия: {имя}». */
async function openMenu(name: string) {
  const trigger = container.querySelector<HTMLElement>(`[aria-label="Действия: ${name}"]`);
  expect(trigger, `⋮ «${name}»`).not.toBeNull();
  await act(async () => {
    trigger?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await settle(200);
}

/**
 * The item of the row whose menu was opened. Tamagui keeps a closed sheet in the
 * tree, so with several rows the same label exists more than once; the list
 * order makes the first match the opened row.
 */
function openedMenuItem(label: string): HTMLElement {
  const nodes = Array.from(
    document.querySelectorAll<HTMLElement>('button, [role="button"], [role="link"]'),
  ).filter((node) => {
    const value = (node.textContent ?? "").trim();
    // A disabled item carries its reason as a second line; the label still leads.
    return value === label || value.startsWith(label);
  });
  expect(nodes.length, `пункт «${label}»`).toBeGreaterThan(0);
  return nodes[0];
}

async function pressMenuItem(name: string, label: string) {
  await openMenu(name);
  await act(async () => {
    openedMenuItem(label).dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await settle(200);
}

/** Every control with that exact text, open sheet or visible row. */
function controlsWithText(label: string): HTMLElement[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>('button, [role="button"], [role="link"]'),
  ).filter((node) => (node.textContent ?? "").trim() === label);
}

/** Text of the whole document: layers render in a portal outside the container. */
function bodyText(): string {
  return document.body.textContent ?? "";
}

/** A button of the open confirm dialog (`alertdialog`), by its exact label. */
function confirmDialogButton(label: string): HTMLElement {
  const dialog = document.querySelector('[role="alertdialog"]');
  const target = Array.from(
    dialog?.querySelectorAll<HTMLElement>('button, [role="button"]') ?? [],
  ).find((node) => (node.textContent ?? "").trim() === label);
  expect(target, `кнопка «${label}» в confirm`).not.toBeUndefined();
  return target as HTMLElement;
}

/** The screen itself; a second call re-renders it, which is how a route change lands. */
async function render() {
  await act(async () => {
    root.render(
      <AuthProvider>
        <SearchScreen />
      </AuthProvider>,
    );
  });
}

async function mount() {
  await render();
  await settle(0);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
  resetSectionPages();
  links.pressed.length = 0;
  route.params = {};
  zone.deviceTimeZone.mockReturnValue("Europe/Minsk");
  navigation.canGoBack.mockReturnValue(false);
  block.blockUser.mockResolvedValue({ ok: true, outcome: "BLOCKED" });
  circle.cancelFriendInvite.mockResolvedValue({ ok: true, outcome: "CANCELLED" });
  circle.removeFriend.mockResolvedValue({ ok: true, outcome: "REMOVED" });
  answers();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.useRealTimers();
});

describe("поиск: гейт сессии", () => {
  it("пока сессия неизвестна, показывает общий экран загрузки", async () => {
    api.apiRequest.mockReturnValue(new Promise(() => {}));
    await mount();

    expect(navigation.replace).not.toHaveBeenCalled();
    expect(container.querySelector('[data-testid="session-loading"]')).not.toBeNull();
  });

  it("аноним уходит на вход с возвратом в поиск", async () => {
    api.apiRequest.mockResolvedValue({ ok: false, code: "UNAUTHENTICATED", message: "" });
    await mount();

    expect(navigation.replace).toHaveBeenCalledWith({
      pathname: "/login",
      params: { next: "/community/search" },
    });
  });

  it("обрыв сети при проверке сессии: экран ошибки с «Повторить», без входа", async () => {
    api.apiRequest.mockResolvedValue({ ok: false, network: true });
    await mount();

    expect(navigation.replace).not.toHaveBeenCalled();
    expect(container.querySelector('[data-testid="session-error"]')).not.toBeNull();

    signedIn();
    await pressLabel("Повторить");
    expect(container.querySelector('[data-testid="search-input"]')).not.toBeNull();
  });
});

describe("поиск: до ввода", () => {
  it("показывает текст без заголовка и не дергает API", async () => {
    signedIn();
    await mount();

    expect(text()).toContain("Найдите человека по нику или имени.");
    expect(search.searchUsers).not.toHaveBeenCalled();
  });

  /**
   * Story 6.2: «Поиск» is a tab root — a root has no history of its own, so the
   * manual «Назад» is gone and the system back opens «Вишлист».
   */
  it("у корня вкладки нет ручной ссылки «Назад»", async () => {
    signedIn();
    await mount();

    expect(container.querySelector('[aria-label="Назад"]')).toBeNull();
    const back = Array.from(
      container.querySelectorAll<HTMLElement>('button, [role="button"], [role="link"]'),
    ).filter((node) => (node.textContent ?? "").trim() === "Назад");
    expect(back).toHaveLength(0);
  });

  it("пробелы и одинокий @ — всё ещё «до ввода», без запроса", async () => {
    signedIn();
    await mount();

    await type("   ");
    await settle();
    await type("@");
    await settle();

    expect(text()).toContain("Найдите человека по нику или имени.");
    expect(search.searchUsers).not.toHaveBeenCalled();
  });
});

describe("поиск: шапка", () => {
  it("показывает название бренда, а не сырой ключ app.brandName", async () => {
    signedIn();
    await mount();

    expect(text()).toContain(PRODUCT_NAME);
    expect(text()).not.toContain("brandName");
  });
});

describe("поиск: debounce и выдача", () => {
  it("не дергает API до паузы и запрашивает один раз после 300 мс", async () => {
    signedIn();
    search.searchUsers.mockResolvedValue({ ok: true, users: [alena] });
    await mount();

    await type("ал");
    expect(search.searchUsers).not.toHaveBeenCalled();

    await settle(299);
    expect(search.searchUsers).not.toHaveBeenCalled();

    await settle(1);
    expect(search.searchUsers).toHaveBeenCalledTimes(1);
    expect(search.searchUsers).toHaveBeenCalledWith("ал");
  });

  it("показывает имя и @ник, без желаний, и ведёт настоящей ссылкой в профиль", async () => {
    signedIn();
    search.searchUsers.mockResolvedValue({ ok: true, users: [alena, ivan] });
    await mount();

    await type("а");
    await settle();

    expect(text()).toContain("Алёна");
    expect(text()).toContain("@alena");
    expect(text()).toContain("Иван");
    expect(text()).toContain("@ivan");
    expect(text()).not.toContain("Плед");
    expect(text()).not.toContain("Открыт");
    expect(container.querySelectorAll('[data-testid="wish-card"]')).toHaveLength(0);

    const anchors = Array.from(
      container.querySelectorAll<HTMLAnchorElement>('[data-testid="search-content"] a'),
    );
    expect(anchors.map((anchor) => anchor.getAttribute("href"))).toEqual(["/u/alena", "/u/ivan"]);
    expect(container.querySelectorAll("a a")).toHaveLength(0);

    const link = container.querySelector<HTMLAnchorElement>('a[href="/u/alena"]');
    expect(link).not.toBeNull();
    expect(link?.getAttribute("role")).toBe("link");
    expect(link?.getAttribute("aria-label")).toBe("Открыть профиль: Алёна, @alena");

    await act(async () => {
      link?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(links.pressed).toEqual(["/u/alena"]);
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it("@ в поле не попадает в запрос", async () => {
    signedIn();
    search.searchUsers.mockResolvedValue({ ok: true, users: [alena] });
    await mount();

    await type("@alena");
    await settle();

    expect(search.searchUsers).toHaveBeenCalledWith("alena");
  });

  it("0 результатов — пустое состояние, не ошибка", async () => {
    signedIn();
    search.searchUsers.mockResolvedValue({ ok: true, users: [] });
    await mount();

    await type("никого");
    await settle();

    expect(text()).toContain("Никого не нашли");
    expect(text()).toContain(
      "Проверьте ник или имя. Скрытых из поиска можно открыть только по ссылке.",
    );
    expect(text()).not.toContain("Повторить");
  });

  it("загрузка — skeleton с именованным busy-регионом", async () => {
    signedIn();
    search.searchUsers.mockReturnValue(new Promise(() => {}));
    await mount();

    await type("ал");
    await settle();

    const loading = container.querySelector('[data-testid="search-loading"]');
    expect(loading).not.toBeNull();
    expect(loading?.getAttribute("aria-busy")).toBe("true");
    expect(loading?.getAttribute("aria-label")).toBe("Ищем людей");
    expect(container.querySelectorAll('[data-testid="person-row-skeleton"]')).toHaveLength(3);
  });

  it("ошибка сети — «Повторить» повторяет тот же запрос", async () => {
    signedIn();
    search.searchUsers.mockResolvedValue({ ok: false, network: true });
    await mount();

    await type("ал");
    await settle();
    expect(text()).toContain("Не получилось загрузить. Проверьте сеть.");
    expect(text()).toContain("Повторить");

    search.searchUsers.mockResolvedValue({ ok: true, users: [alena] });
    await pressLabel("Повторить");

    expect(search.searchUsers).toHaveBeenCalledTimes(2);
    expect(text()).toContain("Алёна");
  });

  it("невалидное тело — общий текст ошибки, не «нет сети»", async () => {
    signedIn();
    search.searchUsers.mockResolvedValue({ ok: false, invalid: true });
    await mount();

    await type("ал");
    await settle();

    expect(text()).toContain("Не получилось загрузить. Попробуйте ещё раз.");
  });

  it("очистка поля возвращает «до ввода» и не шлёт лишний запрос", async () => {
    signedIn();
    search.searchUsers.mockResolvedValue({ ok: true, users: [alena] });
    await mount();

    await type("ал");
    await settle();
    expect(text()).toContain("Алёна");

    await pressAria("Очистить");

    expect(input().value).toBe("");
    expect(text()).toContain("Найдите человека по нику или имени.");
    expect(text()).not.toContain("Алёна");
    expect(search.searchUsers).toHaveBeenCalledTimes(1);
  });

  it("устаревший ответ не перетирает более новый", async () => {
    signedIn();
    let resolveFirst!: (value: unknown) => void;
    search.searchUsers.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirst = resolve;
        }),
    );
    search.searchUsers.mockResolvedValueOnce({ ok: true, users: [ivan] });
    await mount();

    await type("ал");
    await settle();
    await type("иван");
    await settle();
    expect(text()).toContain("Иван");

    await act(async () => {
      resolveFirst({ ok: true, users: [alena] });
      await Promise.resolve();
    });

    expect(text()).toContain("Иван");
    expect(text()).not.toContain("Алёна");
  });

  it("401: чистит сессию и уходит на вход с причиной", async () => {
    signedIn();
    search.searchUsers.mockResolvedValue({
      ok: false,
      code: "UNAUTHENTICATED",
      message: "",
    });
    await mount();

    await type("ал");
    await settle();

    expect(store.clearSessionToken).toHaveBeenCalled();
    expect(navigation.replace).toHaveBeenCalledWith({
      pathname: "/login",
      params: { next: "/community/search", reason: "session_expired" },
    });
  });
});

/**
 * Story 4.3.3 / CLE-72: `/community/friends` sends its zero-result text to
 * `/community/search` as `?q=`. The field opens with that text and the usual
 * 300 ms pause runs the search; a plain entry stays «до ввода».
 */
describe("поиск: запрос из «Искать среди всех пользователей» (Story 4.3.3)", () => {
  it("q подставляется в поле сразу и уходит в searchUsers после debounce", async () => {
    route.params = { q: "алёна" };
    signedIn();
    search.searchUsers.mockResolvedValue({ ok: true, users: [alena] });
    await mount();

    expect(input().value).toBe("алёна");
    expect(search.searchUsers).not.toHaveBeenCalled();

    await settle(299);
    expect(search.searchUsers).not.toHaveBeenCalled();

    await settle(1);
    expect(search.searchUsers).toHaveBeenCalledTimes(1);
    expect(search.searchUsers).toHaveBeenCalledWith("алёна");
    expect(text()).toContain("Алёна");
  });

  it("q массивом: берётся одно значение", async () => {
    route.params = { q: ["иван", "алёна"] };
    signedIn();
    search.searchUsers.mockResolvedValue({ ok: true, users: [ivan] });
    await mount();

    expect(input().value).toBe("иван");

    await settle();
    expect(search.searchUsers).toHaveBeenCalledWith("иван");
  });

  it("пустой q — поле пустое, запроса нет", async () => {
    route.params = { q: "" };
    signedIn();
    await mount();

    expect(input().value).toBe("");
    expect(text()).toContain("Найдите человека по нику или имени.");

    await settle();
    expect(search.searchUsers).not.toHaveBeenCalled();
  });

  it("смена q на уже открытом экране подставляет новое значение", async () => {
    signedIn();
    search.searchUsers.mockResolvedValue({ ok: true, users: [alena] });
    await mount();

    await type("ал");
    await settle();
    expect(text()).toContain("Алёна");

    route.params = { q: "иван" };
    search.searchUsers.mockResolvedValue({ ok: true, users: [ivan] });
    await render();

    expect(input().value).toBe("иван");
    await settle();
    expect(search.searchUsers).toHaveBeenLastCalledWith("иван");
    expect(text()).toContain("Иван");
  });

  it("тот же q не перетирает то, что человек уже набрал", async () => {
    route.params = { q: "ал" };
    signedIn();
    search.searchUsers.mockResolvedValue({ ok: true, users: [alena] });
    await mount();

    await settle();
    expect(input().value).toBe("ал");

    await type("алёна");
    await render();
    await settle();

    expect(input().value).toBe("алёна");
  });
});

/**
 * CLE-153/П5.6, D-81, Story 4.8: у страницы поиска своя строка разделов со
 * счётчиками, «Поиск» активен, а «Найти знакомых» — пункт страницы. Счётчики
 * берутся из общих первых страниц раздела, а не из второго запроса.
 */
describe("поиск: раздел «Сообщество» (CLE-153/П5.6)", () => {
  it("рисует строку разделов, активный «Поиск» и счётчики из первых страниц", async () => {
    circle.fetchFriends.mockResolvedValue(circlePage([], 3));
    circle.fetchSubscriptions.mockResolvedValue(circlePage([], 4));
    circle.fetchSubscribers.mockResolvedValue(circlePage([], 5));
    circle.fetchInvites.mockResolvedValue(invitesPage([], []));
    signedIn();
    await mount();

    const nav = testId("community-nav");
    expect(nav).not.toBeNull();
    expect(nav?.querySelector('a[href="/community/search"]')?.getAttribute("aria-current")).toBe(
      "page",
    );
    expect(nav?.textContent).toContain("Друзья(3)");
    expect(nav?.textContent).toContain("Я подписан(4)");
    expect(nav?.textContent).toContain("Мои подписчики(5)");
    expect(nav?.textContent).toContain("Запросы(0)");
    // Один ответ на список: счётчик не читает список второй раз.
    expect(circle.fetchFriends).toHaveBeenCalledTimes(1);
    expect(circle.fetchSubscriptions).toHaveBeenCalledTimes(1);
    expect(circle.fetchSubscribers).toHaveBeenCalledTimes(1);
    expect(circle.fetchInvites).toHaveBeenCalledTimes(1);
  });

  it("«Найти знакомых» — пункт страницы и открывает /community/contacts", async () => {
    signedIn();
    await mount();

    const item = testId("search-find-contacts");
    expect(item).not.toBeNull();
    expect(item?.textContent).toBe("Найти знакомых");

    await pressLabel("Найти знакомых");
    expect(navigation.push).toHaveBeenCalledWith("/community/contacts");
  });

  it("у каждой строки есть ⋮, а у своей карточки — нет; под результатом кнопок нет", async () => {
    signedIn();
    search.searchUsers.mockResolvedValue({ ok: true, users: [alena, ownCard] });
    await mount();

    await type("ал");
    await settle();

    expect(testId("search-menu-alena")).not.toBeNull();
    expect(testId("search-menu-anya")).toBeNull();
    // Старые кнопки под строкой не вернулись: всё живёт в меню.
    expect(testId("search-add-friend")).toBeNull();
    expect(testId("search-subscription")).toBeNull();
    expect(testId("search-block")).toBeNull();
    expect(container.querySelectorAll("a button")).toHaveLength(0);

    const link = container.querySelector<HTMLElement>('a[href="/u/alena"]');
    expect(link).not.toBeNull();
    expect(link?.contains(testId("search-menu-alena") as Node)).toBe(false);
  });
});

describe("поиск: меню и действия по отношению (CLE-89, D-81)", () => {
  it("своя карточка — без чипа и без меню", async () => {
    signedIn();
    search.searchUsers.mockResolvedValue({ ok: true, users: [ownCard] });
    await mount();

    await type("аня");
    await settle();

    expect(testId("search-row-anya")).not.toBeNull();
    expect(text()).not.toContain("Это вы");
    expect(testId("search-menu-anya")).toBeNull();
  });

  it("нет связи: «Позвать в друзья» в ⋮ зовёт sendFriendInvite и даёт «Ожидает ответа»", async () => {
    signedInWith({
      "/api/v1/u/alena/invite": { ok: true, data: { outcome: "INVITED" } },
    });
    search.searchUsers.mockResolvedValue({ ok: true, users: [alena] });
    await mount();

    await type("ал");
    await settle();

    await pressMenuItem("Алёна", "Позвать в друзья");

    expect(actionCalls("/api/v1/u/alena/invite")).toHaveLength(1);
    expect(api.apiRequest).toHaveBeenCalledWith("/api/v1/u/alena/invite", { method: "POST" });
    expect(testId("search-row-alena")?.textContent).toContain("Ожидает ответа");
    expect(text()).toContain("Приглашение отправлено");
    expect(links.pressed).toHaveLength(0);
    expect(navigation.push).not.toHaveBeenCalled();

    // Исходящее приглашение: в меню теперь «Отменить».
    await openMenu("Алёна");
    expect(controlsWithText("Отменить")).toHaveLength(1);
  });

  it("позднее подтверждение приглашения обновляет строку в результатах другого запроса", async function inviteAcrossQueries() {
    let finishInvite: (result: { ok: true; data: { outcome: "INVITED" } }) => void = () => {};
    signedInWith({
      "/api/v1/u/alena/invite": new Promise(function defer(resolve) { finishInvite = resolve; }),
    });
    search.searchUsers.mockResolvedValue({ ok: true, users: [alena] });
    await mount();
    await type("ал");
    await settle();
    await pressMenuItem("Алёна", "Позвать в друзья");
    await type("алё");
    await settle();
    expect(testId("search-row-alena")?.textContent).not.toContain("Ожидает ответа");
    await act(async function inviteFinished() {
      finishInvite({ ok: true, data: { outcome: "INVITED" } });
    });
    expect(testId("search-row-alena")?.textContent).toContain("Ожидает ответа");
  });

  it("«Ожидает ответа» — чип высотой как кнопка", async () => {
    signedIn();
    search.searchUsers.mockResolvedValue({ ok: true, users: [ivan] });
    await mount();

    await type("ив");
    await settle();

    const chip = container.querySelector<HTMLElement>('[name="GLRelationshipChip"]');
    expect(chip?.textContent).toBe("Ожидает ответа");
    expect(paintedValue(chip as Element, "min-height", 360)).toBe(
      "var(--t-size-control-height)",
    );
  });

  it("«Отменить приглашение» в ⋮ зовёт cancelFriendInvite и возвращает «нет связи»", async () => {
    signedIn();
    search.searchUsers.mockResolvedValue({ ok: true, users: [ivan] });
    await mount();

    await type("ив");
    await settle();

    await pressMenuItem("Иван", "Отменить");

    expect(circle.cancelFriendInvite).toHaveBeenCalledWith("ivan");
    expect(text()).toContain("Приглашение отменено");
    expect(text()).not.toContain("Ожидает ответа");

    await openMenu("Иван");
    expect(controlsWithText("Позвать в друзья")).toHaveLength(1);
    expect(controlsWithText("Отменить")).toHaveLength(0);
  });

  it("друзья: чип «Друзья», в ⋮ нет подписки, есть «Удалить из друзей» и блок", async () => {
    signedIn();
    search.searchUsers.mockResolvedValue({ ok: true, users: [friend] });
    await mount();

    await type("ф");
    await settle();

    expect(text()).toContain("Друзья");
    await openMenu("Фёдор");
    expect(controlsWithText("Удалить из друзей")).toHaveLength(1);
    expect(controlsWithText("Заблокировать")).toHaveLength(1);
    expect(controlsWithText("Подписаться")).toHaveLength(0);
    expect(controlsWithText("Отписаться")).toHaveLength(0);
  });

  it("удаление из друзей: confirm, removeFriend и строка остаётся без связи", async () => {
    signedIn();
    search.searchUsers.mockResolvedValue({ ok: true, users: [friend] });
    await mount();

    await type("ф");
    await settle();

    await pressMenuItem("Фёдор", "Удалить из друзей");
    const dialog = document.querySelector('[role="alertdialog"]');
    expect(dialog?.textContent).toContain("Удалить Фёдор из друзей?");
    expect(dialog?.textContent).toContain(
      "Желания «друзьям» перестанут быть видны друг другу. Брони останутся.",
    );
    expect(circle.removeFriend).not.toHaveBeenCalled();

    await act(async () => {
      confirmDialogButton("Удалить").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle(300);

    expect(circle.removeFriend).toHaveBeenCalledWith("fedor");
    expect(testId("search-row-fedor")).not.toBeNull();
    expect(text()).toContain("Фёдор удалён из друзей");
    expect(testId("search-row-fedor")?.textContent).not.toContain("Друзья");

    await openMenu("Фёдор");
    expect(controlsWithText("Позвать в друзья")).toHaveLength(1);
  });

  it("отклонённое приглашение: чип «Отклонено», пункт приглашения выключен с часами", async () => {
    signedIn();
    search.searchUsers.mockResolvedValue({
      ok: true,
      users: [
        {
          displayName: "Дарья",
          nick: "darya",
          relationship: "NONE",
          inviteCooldown: { hours: 3, rejected: true },
        },
      ],
    });
    await mount();

    await type("да");
    await settle();

    expect(text()).toContain("Отклонено");
    await openMenu("Дарья");
    expect(bodyText()).toContain("Можно снова через 3 ч");

    await act(async () => {
      openedMenuItem("Позвать в друзья").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle(400);
    expect(actionCalls("/api/v1/u/darya/invite")).toHaveLength(0);
  });

  it("живое окно без «Отклонено»: пункт выключен, часы в подсказке, запроса нет", async () => {
    signedIn();
    search.searchUsers.mockResolvedValue({
      ok: true,
      users: [
        {
          displayName: "Дарья",
          nick: "darya",
          relationship: "NONE",
          inviteCooldown: { hours: 5, rejected: false },
        },
      ],
    });
    await mount();

    await type("да");
    await settle();

    expect(text()).not.toContain("Отклонено");
    await openMenu("Дарья");
    expect(bodyText()).toContain("Можно снова через 5 ч");

    await act(async () => {
      openedMenuItem("Позвать в друзья").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle(400);
    expect(actionCalls("/api/v1/u/darya/invite")).toHaveLength(0);
  });

  it("входящее приглашение: «Принять приглашение» и «Отклонить» в ⋮, чипа «Зовёт в друзья» нет", async () => {
    signedInWith({
      "/api/v1/u/gleb/invite/accept": { ok: true, data: { outcome: "FRIENDS_CREATED" } },
    });
    search.searchUsers.mockResolvedValue({ ok: true, users: [inviter] });
    await mount();

    await type("гл");
    await settle();

    expect(text()).not.toContain("Зовёт в друзья");
    await openMenu("Глеб");
    expect(controlsWithText("Принять приглашение")).toHaveLength(1);
    expect(controlsWithText("Отклонить")).toHaveLength(1);
    expect(controlsWithText("Подписаться")).toHaveLength(1);

    await act(async () => {
      openedMenuItem("Принять приглашение").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle(200);

    expect(actionCalls("/api/v1/u/gleb/invite/accept")).toHaveLength(1);
    expect(actionCalls("/api/v1/u/gleb/invite")).toHaveLength(0);
    expect(text()).toContain("Друзья");
    expect(text()).toContain("Глеб теперь в друзьях");

    await openMenu("Глеб");
    expect(controlsWithText("Принять приглашение")).toHaveLength(0);
    expect(controlsWithText("Удалить из друзей")).toHaveLength(1);
  });

  it("входящее приглашение: «Отклонить» зовёт reject и оставляет окно отказа", async () => {
    signedInWith({
      "/api/v1/u/gleb/invite/reject": { ok: true, data: { outcome: "REJECTED" } },
    });
    search.searchUsers.mockResolvedValue({ ok: true, users: [inviter] });
    await mount();

    await type("гл");
    await settle();

    await pressMenuItem("Глеб", "Отклонить");

    expect(actionCalls("/api/v1/u/gleb/invite/reject")).toHaveLength(1);
    expect(text()).not.toContain("Зовёт в друзья");
    await openMenu("Глеб");
    expect(bodyText()).toContain("Можно снова через 24 ч");

    await act(async () => {
      openedMenuItem("Позвать в друзья").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle(400);
    expect(actionCalls("/api/v1/u/gleb/invite")).toHaveLength(0);
  });

  it("FORBIDDEN показывает ту же ошибку, что профиль, и строка остаётся «нет связи»", async () => {
    signedInWith({
      "/api/v1/u/alena/invite": { ok: false, code: "FORBIDDEN", message: "" },
    });
    search.searchUsers.mockResolvedValue({ ok: true, users: [alena] });
    await mount();

    await type("ал");
    await settle();

    await pressMenuItem("Алёна", "Позвать в друзья");

    expect(text()).toContain("Нет доступа.");
    expect(text()).not.toContain("Ожидает ответа");
    await openMenu("Алёна");
    expect(controlsWithText("Позвать в друзья")).toHaveLength(1);
  });

  it("INVITE_COOLDOWN: часы из ответа в тосте и в меню, без чтения профиля", async () => {
    signedInWith({
      "/api/v1/u/alena/invite": {
        ok: false,
        code: "RATE_LIMITED",
        reason: "INVITE_COOLDOWN",
        message: "",
        params: { hours: 7 },
      },
    });
    search.searchUsers.mockResolvedValue({ ok: true, users: [alena] });
    await mount();

    await type("ал");
    await settle();

    await pressMenuItem("Алёна", "Позвать в друзья");

    expect(text()).toContain("Можно снова через 7 ч");
    await openMenu("Алёна");
    expect(bodyText()).toContain("Можно снова через 7 ч");
    // The invite answer carries no profile: no `/u/:nick` read follows (NFR-3).
    expect(actionCalls("/api/v1/u/alena")).toHaveLength(0);
    expect(search.searchUsers).toHaveBeenCalledTimes(1);
  });

  it("ссылка-строка ведёт на профиль и не открывается кнопками меню", async () => {
    signedIn();
    search.searchUsers.mockResolvedValue({ ok: true, users: [inviter] });
    await mount();

    await type("гл");
    await settle();

    const link = container.querySelector<HTMLAnchorElement>('a[href="/u/gleb"]');
    expect(link).not.toBeNull();
    expect(link?.getAttribute("aria-label")).toBe("Открыть профиль: Глеб, @gleb");

    await act(async () => {
      link?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(links.pressed).toEqual(["/u/gleb"]);
  });
});

/**
 * Story 4.6 / CLE-70 F1: подписка живёт в том же ⋮; у друга её нет, потому что
 * дружба уже даёт больше (EXPERIENCE). Пресс пишет одно направленное ребро и
 * не читает профиль или вишлист.
 */
describe("поиск: подписка (Story 4.6, CLE-70 F1)", () => {
  it("нет связи: «Подписаться» в ⋮ шлёт POST и меняется на «Отписаться»", async () => {
    signedInWith({
      "/api/v1/u/alena/subscription": { ok: true, data: { outcome: "SUBSCRIBED" } },
    });
    search.searchUsers.mockResolvedValue({ ok: true, users: [alena] });
    await mount();

    await type("ал");
    await settle();

    await pressMenuItem("Алёна", "Подписаться");

    expect(actionCalls("/api/v1/u/alena/subscription")).toHaveLength(1);
    expect(api.apiRequest).toHaveBeenCalledWith("/api/v1/u/alena/subscription", {
      method: "POST",
    });
    expect(text()).toContain("Вы подписались");
    // A subscription opens PUBLIC only, so no profile read follows (NFR-3).
    expect(actionCalls("/api/v1/u/alena")).toHaveLength(0);

    await openMenu("Алёна");
    expect(controlsWithText("Отписаться")).toHaveLength(1);
    expect(controlsWithText("Позвать в друзья")).toHaveLength(1);
  });

  it("уже подписан: «Отписаться» в ⋮ шлёт DELETE и возвращает «Подписаться»", async () => {
    signedInWith({
      "/api/v1/u/alena/subscription": { ok: true, data: { outcome: "UNSUBSCRIBED" } },
    });
    search.searchUsers.mockResolvedValue({ ok: true, users: [{ ...alena, subscribed: true }] });
    await mount();

    await type("ал");
    await settle();

    await pressMenuItem("Алёна", "Отписаться");

    expect(api.apiRequest).toHaveBeenCalledWith("/api/v1/u/alena/subscription", {
      method: "DELETE",
    });
    expect(text()).toContain("Вы отписались");

    await openMenu("Алёна");
    expect(controlsWithText("Подписаться")).toHaveLength(1);
    expect(controlsWithText("Отписаться")).toHaveLength(0);
  });

  it("исходящее приглашение: подписка остаётся в меню рядом с «Отменить»", async () => {
    signedInWith({
      "/api/v1/u/ivan/subscription": { ok: true, data: { outcome: "SUBSCRIBED" } },
    });
    search.searchUsers.mockResolvedValue({ ok: true, users: [{ ...ivan, subscribed: false }] });
    await mount();

    await type("ив");
    await settle();

    await openMenu("Иван");
    expect(controlsWithText("Отменить")).toHaveLength(1);
    expect(controlsWithText("Подписаться")).toHaveLength(1);

    await act(async () => {
      openedMenuItem("Подписаться").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle(200);

    expect(actionCalls("/api/v1/u/ivan/subscription")).toHaveLength(1);
    expect(text()).toContain("Ожидает ответа");
  });

  it("входящее приглашение: подписка рядом с ответом на приглашение", async () => {
    signedIn();
    search.searchUsers.mockResolvedValue({ ok: true, users: [inviter] });
    await mount();

    await type("гл");
    await settle();

    await openMenu("Глеб");
    expect(controlsWithText("Принять приглашение")).toHaveLength(1);
    expect(controlsWithText("Подписаться")).toHaveLength(1);
  });

  it("друзья и своя карточка: подписки нет", async () => {
    signedIn();
    search.searchUsers.mockResolvedValue({ ok: true, users: [friend, ownCard] });
    await mount();

    await type("ф");
    await settle();

    expect(text()).toContain("Друзья");
    expect(testId("search-menu-anya")).toBeNull();
    await openMenu("Фёдор");
    expect(controlsWithText("Подписаться")).toHaveLength(0);
    expect(controlsWithText("Отписаться")).toHaveLength(0);
  });

  it("живое окно: подписка остаётся в меню рядом с выключенным приглашением", async () => {
    signedIn();
    search.searchUsers.mockResolvedValue({
      ok: true,
      users: [
        {
          displayName: "Дарья",
          nick: "darya",
          relationship: "NONE",
          inviteCooldown: { hours: 5, rejected: false },
          subscribed: true,
        },
      ],
    });
    await mount();

    await type("да");
    await settle();

    await openMenu("Дарья");
    expect(bodyText()).toContain("Можно снова через 5 ч");
    expect(controlsWithText("Отписаться")).toHaveLength(1);
  });

  it("сеть: подписка откатывается, в меню снова «Подписаться», тост остаётся", async () => {
    signedInWith({ "/api/v1/u/alena/subscription": { ok: false, network: true } });
    search.searchUsers.mockResolvedValue({ ok: true, users: [alena] });
    await mount();

    await type("ал");
    await settle();

    await pressMenuItem("Алёна", "Подписаться");

    expect(text()).toContain("Нет сети. Попробуйте ещё раз.");
    expect(text()).not.toContain("Вы подписались");

    await openMenu("Алёна");
    expect(controlsWithText("Подписаться")).toHaveLength(1);
    expect(controlsWithText("Отписаться")).toHaveLength(0);
  });
});

/** Story 4.5: блок в том же ⋮, последним, через confirm, без упоминания брони. */
describe("поиск: блокировка (Story 4.5)", () => {
  async function openBlockConfirm(card: UserSearchCard, query: string): Promise<void> {
    signedIn();
    search.searchUsers.mockResolvedValue({ ok: true, users: [card] });
    await mount();
    await type(query);
    await settle();
    await pressMenuItem(card.displayName, "Заблокировать");
  }

  it("у чужой строки есть блок в меню, у своей — нет меню", async () => {
    signedIn();
    search.searchUsers.mockResolvedValue({ ok: true, users: [alena, ownCard] });
    await mount();

    await type("ал");
    await settle();

    expect(testId("search-menu-alena")).not.toBeNull();
    expect(testId("search-menu-anya")).toBeNull();
    await openMenu("Алёна");
    expect(controlsWithText("Заблокировать")).toHaveLength(1);
  });

  it("confirm называет имя и последствия; «Отмена» не блокирует и оставляет строку", async () => {
    await openBlockConfirm(alena, "ал");

    const dialog = document.querySelector('[role="alertdialog"]');
    expect(dialog?.textContent).toContain("Заблокировать Алёна?");
    expect(dialog?.textContent).toContain(
      "Вы перестанете видеть друг друга, дружба и подписки удалятся.",
    );
    expect(dialog?.textContent).not.toContain("бронь");
    expect(block.blockUser).not.toHaveBeenCalled();

    await act(async () => {
      confirmDialogButton("Отмена").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle(300);

    expect(block.blockUser).not.toHaveBeenCalled();
    expect(text()).toContain("Алёна");
  });

  it("блок убирает строку и говорит toast", async () => {
    await openBlockConfirm(alena, "ал");

    await act(async () => {
      confirmDialogButton("Заблокировать").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle(300);

    expect(block.blockUser).toHaveBeenCalledWith("alena");
    expect(testId("search-menu-alena")).toBeNull();
    expect(text()).toContain("Никого не нашли");
    expect(text()).toContain("Алёна заблокирован");
  });

  it("подтверждённый блок применяется и к позднему ответу на другой запрос", async function blockWhileQueryChanges() {
    let finishBlock: (result: { ok: true; outcome: "BLOCKED" }) => void = () => {};
    let finishSearch: (result: { ok: true; users: UserSearchCard[] }) => void = () => {};
    block.blockUser.mockImplementationOnce(function delayedBlock() {
      return new Promise(function defer(resolve) { finishBlock = resolve; });
    });
    await openBlockConfirm(alena, "ал");
    await act(async function confirmBlock() {
      confirmDialogButton("Заблокировать").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    search.searchUsers.mockImplementationOnce(function delayedSearch() {
      return new Promise(function defer(resolve) { finishSearch = resolve; });
    });
    await type("алё");
    await settle();
    expect(search.searchUsers).toHaveBeenLastCalledWith("алё");
    await act(async function blockThenSearch() {
      finishBlock({ ok: true, outcome: "BLOCKED" });
      await Promise.resolve();
    });
    await act(async function staleReply() {
      finishSearch({ ok: true, users: [alena] });
    });
    expect(testId("search-menu-alena")).toBeNull();
    expect(text()).toContain("Никого не нашли");
  });

  it("ошибка сети возвращает строку и оставляет toast «Нет сети»", async () => {
    block.blockUser.mockResolvedValue({ ok: false, network: true });
    await openBlockConfirm(alena, "ал");

    await act(async () => {
      confirmDialogButton("Заблокировать").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle(300);

    expect(testId("search-menu-alena")).not.toBeNull();
    expect(text()).toContain("Нет сети. Попробуйте ещё раз.");
    expect(text()).not.toContain("заблокирован");
  });
});
