// @vitest-environment happy-dom
import { formatDate, formatPrice, type GiftCard } from "@gift-list/contracts";
import { breakpoints, spacing } from "@gift-list/ui";
import { act, useState, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "@/session/auth-context";
import { controls, dialogElement, settle } from "@/test/dom";
import { declarationsFor, findByPaint, paintedSpace, paintedValue } from "@/test/tamagui-css";
import { ToastHost } from "@/ui/toast";
import { OwnerWishlist, type OwnerWishlistToast } from "@/wishlist/owner-wishlist";

/**
 * П4.1/П4.7 (D-71): the owner's list lives inside the shared wishlist screen
 * `/u/{nick}`. This file covers the list itself — grid, «+», «Получено», archive,
 * ⋯, toasts — through the same contract the profile screen gives it: the list
 * hands a notice up, and the page draws the host. The whole-page mode of П4.1 was
 * removed in П4.7: no route used it after `/` became the home showroom (D-70).
 */
function MyWishlistScreen() {
  const [toast, setToast] = useState<OwnerWishlistToast | null>(null);

  return (
    <>
      <OwnerWishlist onToast={setToast} />
      {toast ? (
        <ToastHost
          message={toast.message}
          tone={toast.tone}
          onDismiss={function dismiss() {
            setToast(null);
          }}
          action={toast.action}
          actionRef={toast.actionRef}
          durationMs={toast.durationMs}
        />
      ) : null}
    </>
  );
}

MyWishlistScreen.displayName = "MyWishlistScreen";

const api = vi.hoisted(() => ({ apiRequest: vi.fn() }));
const store = vi.hoisted(() => ({ clearSessionToken: vi.fn() }));
const zone = vi.hoisted(() => ({ deviceTimeZone: vi.fn() }));
const navigation = vi.hoisted(() => ({
  replace: vi.fn(),
  push: vi.fn(),
  navigate: vi.fn(),
  setParams: vi.fn(),
}));
/**
 * Search params stand-in: the create screen hands its «Добавлено в вишлист» notice
 * over in `?toast=`, and `setParams` is where the list drops it again.
 */
const search = vi.hoisted(() => ({ params: {} as Record<string, string | undefined> }));

/**
 * `useFocusEffect` stand-in: expo-router runs the callback while the screen is focused
 * and its cleanup when it blurs. `blur()`/`refocus()` walk the screen through that,
 * like a back navigation from `/gifts/new` would.
 */
const focusStore = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  return {
    focused: true,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    snapshot: () => focusStore.focused,
    set: (next: boolean) => {
      focusStore.focused = next;
      for (const listener of listeners) listener();
    },
    reset: () => {
      listeners.clear();
      focusStore.focused = true;
    },
  };
});

vi.mock("@/api/client", () => api);
vi.mock("@/platform/session-token", () => store);
vi.mock("@/session/device-time-zone", () => zone);
vi.mock("expo-linking", () => ({ openURL: vi.fn() }));
// The confirm dialog draws its close cross with `expo-symbols`, which loads a symbol
// font at runtime; the icon is decorative, so a stub is enough on the wishlist screen.
vi.mock("expo-symbols", async () => {
  const React = await import("react");
  return {
    SymbolView: () => React.createElement("span", { "data-testid": "symbol" }),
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

  /** `app.gift.status` resolves the same way `useTranslations` prefixes a namespace. */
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
vi.mock("expo-router", async () => {
  const React = await import("react");
  return {
    router: navigation,
    Stack: { Screen: () => null },
    useLocalSearchParams: () => search.params,
    // An honest `asChild`: the router's `Link` hands `href` and `onPress` to its
    // only child and draws nothing of its own — the wish card itself is the anchor.
    Link: function Link({
      href,
      asChild,
      children,
    }: {
      href: unknown;
      asChild?: boolean;
      children: React.ReactElement<Record<string, unknown>>;
    }) {
      if (!asChild) return React.createElement("a", { href: String(href) }, children);
      return React.cloneElement(children, {
        href:
          typeof href === "string"
            ? href
            : (href as { pathname?: string } | null | undefined)?.pathname,
        onPress: function onPress() {
          navigation.push(href);
        },
      });
    },
    useFocusEffect: (effect: () => void | (() => void)) => {
      const focused = React.useSyncExternalStore(
        focusStore.subscribe,
        focusStore.snapshot,
        focusStore.snapshot,
      );
      React.useEffect(() => {
        if (!focused) return undefined;
        // Like expo-router: re-runs when the callback identity changes, cleans up on blur.
        return effect();
      }, [effect, focused]);
    },
  };
});
vi.mock("react-native-safe-area-context", async () => {
  const React = await import("react");
  return {
    SafeAreaView: ({ children }: { children?: React.ReactNode }) =>
      React.createElement("div", null, children),
    // Review m7: the grid subtracts these from the window width; the browser mock
    // has no notch, so the grid maths falls back to the plain window.
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const user = {
  id: "u1",
  email: "a@b.test",
  name: "Аня",
  nick: "anya",
  timeZone: "Europe/Minsk",
};

function gift(overrides: Partial<GiftCard> = {}): GiftCard {
  return {
    id: "g1",
    title: "Наушники",
    description: null,
    priceAmount: 250000,
    priceCurrency: "RUB",
    linkUrl: null,
    visibility: "PUBLIC",
    quantity: "SINGLE",
    expiresOn: null,
    archivedAt: null,
    tags: [],
    status: "OPEN",
    reservedBy: null,
    reservationLabel: null,
    ownerAction: null,
    ...overrides,
  };
}

/** `/api/v1/me` answers with the session; a single wish answers with that card; the rest with the list. */
function respond(gifts: unknown, session: unknown = { ok: true, data: user }) {
  api.apiRequest.mockImplementation((path: string) => {
    if (path === "/api/v1/me") return Promise.resolve(session);
    const one = /^\/api\/v1\/me\/gifts\/([^/]+)$/.exec(path);
    if (one && gifts && typeof gifts === "object" && gifts !== null && "data" in gifts) {
      const data = (gifts as { data?: { gifts?: { id: string }[] } }).data;
      const card = data?.gifts?.find(function sameId(item) {
        return item.id === decodeURIComponent(one[1] ?? "");
      });
      if (card) return Promise.resolve({ ok: true, data: card });
      return Promise.resolve({ ok: false, code: "NOT_FOUND", message: "Gift not found" });
    }
    return Promise.resolve(gifts);
  });
}

function giftsAnswer(cards: unknown[], publicToken?: string) {
  return {
    ok: true,
    data:
      publicToken === undefined
        ? { access: "gifts", gifts: cards }
        : { access: "gifts", gifts: cards, publicToken },
  };
}

let root: Root;
let container: HTMLElement;

/** Everything on screen, layers included: a `Dialog` is portalled outside the container. */
function text(): string {
  return document.body.textContent ?? "";
}

/**
 * The Story 1.1 smoke screen must not come back (kept from the deleted
 * `home-screen.test.tsx`). «желание» itself is not checked: the empty state
 * legitimately uses the word.
 */
function expectNoSmoke() {
  expect(text()).not.toContain("Контракт на месте");
  expect(text()).not.toContain("задан");
  expect(text()).not.toContain("Войти");
  expect(text()).not.toContain("Регистрация");
  expect(text()).not.toContain("Алёна");
  expect(text()).not.toContain(formatDate("2026-10-31", "ru"));
  expect(text()).not.toContain(formatPrice(1050, "BYN", "ru"));
  expect(text()).not.toContain(formatPrice(250000, "RUB", "ru"));
}

function button(label: string): HTMLElement | undefined {
  return controls(document).find((node) =>
    (node.textContent ?? "").includes(label),
  );
}

/**
 * The «+» card of D-84 п. 14: a real `<a href="/gifts/new">` inside the first
 * `listitem`, named by its caption. It is a link, not a button, so `controls` above
 * (buttons, radios) never finds it — the same as a wish card.
 */
function addCard(): HTMLAnchorElement | null {
  return container.querySelector<HTMLAnchorElement>(
    '[data-testid="wishlist-add-card"] a[role="link"]',
  );
}

async function pressAddCard() {
  const target = addCard();
  expect(target, "карточка «+»").not.toBeNull();
  await act(async () => {
    target?.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }));
  });
  await settle(10);
}

async function press(label: string) {
  const target = button(label);
  expect(target).toBeDefined();
  await act(async () => {
    target?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await settle(10);
}

/** The toast's close cross: an icon button, so its name comes from `aria-label`. */
async function dismissToast() {
  const target = container.querySelector<HTMLElement>('[aria-label="Закрыть"]');
  expect(target).not.toBeNull();
  await act(async () => {
    target?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await settle(10);
}

/** Leaves the screen for another route (the composer), as a push would. */
async function blur() {
  await act(async () => {
    focusStore.set(false);
  });
}

/** Comes back to the screen, as a back navigation from the composer would. */
async function refocus() {
  await act(async () => {
    focusStore.set(true);
  });
}

/** Every read of the owner list, so a refocus refetch is countable. */
function listReads(): number {
  return api.apiRequest.mock.calls.filter(([path]) => path === "/api/v1/me/gifts").length;
}

async function mount(extra?: ReactNode) {
  await act(async () => {
    root.render(
      <AuthProvider>
        <MyWishlistScreen />
        {extra}
      </AuthProvider>,
    );
  });
}

/**
 * The width `useWindowDimensions` reads on web: happy-dom has no layout, so
 * `documentElement.clientWidth` stays 0 unless a test sets it. `resize` makes the
 * mounted screen re-render with the new value, as a browser window resize would.
 */
async function setViewportWidth(width: number) {
  Object.defineProperty(document.documentElement, "clientWidth", {
    configurable: true,
    value: width,
  });
  await act(async () => {
    window.dispatchEvent(new Event("resize"));
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  focusStore.reset();
  search.params = {};
  zone.deviceTimeZone.mockReturnValue("Europe/Minsk");
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllEnvs();
  // Back to the browser mock's own (unmeasured) width for the next test.
  Reflect.deleteProperty(document.documentElement, "clientWidth");
  window.dispatchEvent(new Event("resize"));
});

describe("мой вишлист: список", () => {
  it("рисует список владельца без smoke и без ссылки поддержки в футере (D-53)", async () => {
    respond(giftsAnswer([]));
    await mount();

    expect(text()).not.toContain("Написать в техподдержку");
    expectNoSmoke();
  });

  it("пока грузится, показывает skeleton без карточек и пустого состояния", async () => {
    respond(new Promise(() => {}));
    await mount();
    expect(container.querySelectorAll('[data-testid="wish-card-skeleton"]')).toHaveLength(3);
    expect(text()).not.toContain("Пока пусто");
    expect(button("Добавить желание")).toBeUndefined();
    expect(addCard()).toBeNull();
  });

  /**
   * `EXPERIENCE.md` → State Patterns → «Загрузка»: the skeleton is one busy region
   * with a name, not three anonymous boxes for a screen reader.
   */
  it("skeleton объявлен диктору: одна занятая область с подписью «Загружаем вишлист»", async () => {
    respond(new Promise(() => {}));
    await mount();

    const region = container.querySelector('[data-testid="my-wishlist-loading"]');
    expect(region).not.toBeNull();
    expect(region?.getAttribute("role")).toBe("status");
    expect(region?.getAttribute("aria-busy")).toBe("true");
    expect(region?.getAttribute("aria-label")).toBe("Загружаем вишлист");
    expect(region?.querySelectorAll('[data-testid="wish-card-skeleton"]')).toHaveLength(3);
  });

  it("показывает все свои желания, включая «секрет», со статусом", async () => {
    respond(
      giftsAnswer([
        gift(),
        gift({
          id: "g2",
          title: "Свитер",
          priceAmount: 1050,
          priceCurrency: "BYN",
          visibility: "FRIENDS",
          // D-49: a stale reserved response with the holder name still reads as open.
          status: "RESERVED",
          reservedBy: { id: "u2", nick: "oleg", displayName: "Олег" },
        }),
        gift({
          id: "g3",
          title: "Книга",
          priceAmount: null,
          priceCurrency: null,
          visibility: "SECRET",
          status: "CLOSED",
        }),
      ]),
    );
    await mount();
    // Story 5.3: a closed wish lives in the collapsed «Получено (1)».
    await press("Получено (1)");

    expect(text()).toContain("Наушники");
    expect(text()).toContain(formatPrice(250000, "RUB", "ru"));
    expect(text()).toContain("Свитер");
    expect(text()).toContain(formatPrice(1050, "BYN", "ru"));
    expect(text()).toContain("Книга");
    expect(text()).not.toContain("Открыт");
    expect(text()).toContain("Получен");
    expect(text()).not.toContain("Забронирован");
    expect(text()).not.toContain("Берёт Олег");
    expect(text()).not.toContain("Пока пусто");
    expect(container.querySelectorAll('[data-testid="wish-card-skeleton"]')).toHaveLength(0);
  });

  /**
   * Review m5. Reviewers flagged the gift grid as a bare `View` tree: screen
   * readers got no list semantics at all. The container is `role="list"` and every
   * card wrapper is `role="listitem"` — RN's DOM role alias, which
   * react-native-web forwards and native maps to the closest accessibility trait.
   */
  it("сетка карточек размечена как список: role list у сетки, role listitem у карточек", async () => {
    respond(giftsAnswer([gift(), gift({ id: "g2", title: "Свитер" })]));
    await mount();

    const list = container.querySelector('[role="list"]');
    expect(list).not.toBeNull();
    const items = list?.querySelectorAll('[role="listitem"]') ?? [];
    // D-84 п. 14: the first cell of the grid is the «+» card, then the wishes in order.
    expect(items).toHaveLength(3);
    expect(items[0]?.textContent).toContain("Добавить желание");
    expect(items[0]?.querySelector('a[href="/gifts/new"]')).not.toBeNull();
    expect(items[1]?.textContent).toContain("Наушники");
    expect(items[2]?.textContent).toContain("Свитер");
  });

  /**
   * D-84 п. 14: the first cell is the «+» card, and it is the only way to start a
   * new wish — neither the header nor the empty state has a composer button. The
   * browser keeps a real `<a href>`: a plain left click goes through the router,
   * Ctrl/Cmd/middle click stays with the browser (a new tab).
   */
  it("первая карточка сетки — «+»: ведёт на /gifts/new, Cmd-клик оставлен браузеру", async () => {
    respond(giftsAnswer([gift()], "tok"));
    await mount();

    const card = addCard();
    expect(card?.getAttribute("href")).toBe("/gifts/new");
    const first = container.querySelector('[role="list"] [role="listitem"]');
    expect(first?.contains(card ?? null)).toBe(true);
    expect(text()).not.toContain("Посмотреть подборки");

    navigation.navigate.mockClear();
    await pressAddCard();
    expect(navigation.navigate).toHaveBeenCalledWith("/gifts/new");

    // Ctrl/Cmd/middle click is the browser's own: the SPA must not navigate.
    navigation.navigate.mockClear();
    await act(async () => {
      card?.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true, metaKey: true }),
      );
    });
    await settle(10);
    expect(navigation.navigate).not.toHaveBeenCalled();
  });

  /**
   * CLE-129, T4.4 (D-63): the owner card is a real link to the wish page
   * `/gifts/{id}`, and the detail dialog is gone. The link lives inside the
   * listitem, so the list semantics above stay exactly as they were.
   * D-54: the card has no visibility chip next to it.
   */
  it("карточка — ссылка на страницу желания, listitem остаётся, диалога нет", async () => {
    respond(giftsAnswer([gift(), gift({ id: "g2", title: "Свитер" })]));
    await mount();

    const items = container.querySelectorAll('[role="list"] [role="listitem"]');
    // D-84 п. 14: the «+» card takes the first cell; the wish cards follow it.
    expect(items).toHaveLength(3);

    // The label is the `DESIGN.md` content phrase; the card itself is the link.
    const card = items[1]?.querySelector('[role="link"]') as HTMLElement | null;
    expect(card?.getAttribute("aria-label")).toContain("Наушники");
    expect(card?.getAttribute("aria-label")).not.toContain("Изменить");
    // The link and its ⋯ menu: two controls, and no visibility chip next to them.
    expect(items[1]?.querySelectorAll('[role="link"]')).toHaveLength(1);
    expect(items[1]?.querySelectorAll('[role="button"]')).toHaveLength(1);
    expect(items[1]?.querySelector("[aria-label^='Видимость:']")).toBeNull();
    // Story 6.4: the ⋯ is named after its wish, and the closed menu says so.
    const menu = items[1]?.querySelector('[role="button"]') as HTMLElement | null;
    expect(menu?.getAttribute("aria-label")).toBe("Меню: Наушники");
    expect(menu?.getAttribute("aria-expanded")).toBe("false");
    // D-84 / `DESIGN.md` → OverflowMenu: an icon button, never the text «⋯».
    expect(menu?.getAttribute("aria-haspopup")).toBe("dialog");
    expect((menu?.textContent ?? "").trim()).toBe("");
    expect(menu?.querySelector("svg")).not.toBeNull();

    await act(async () => {
      card?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle();

    expect(navigation.push).toHaveBeenCalledWith({
      pathname: "/gifts/[id]",
      params: { id: "g1" },
    });
    expect(dialogElement()).toBeNull();
    expect(text()).not.toContain("Изменить желание");
  });

  it("«Изменить» живёт на странице желания, а не в списке", async () => {
    respond(giftsAnswer([gift()]));
    await mount();

    expect(button("Изменить")).toBeUndefined();
    expect(navigation.push).not.toHaveBeenCalledWith({
      pathname: "/gifts/[id]/edit",
      params: { id: "g1" },
    });
  });

  /**
   * D-84 п. 14 (`docs/ui-rules.md` §14, `EXPERIENCE.md` → «Мой вишлист / Пока
   * пусто»): the empty wishlist has no composer button — the grid is one «+» card
   * and the text above it. Story 10.1 keeps the ghost «Посмотреть подборки».
   */
  it("пустой вишлист: «Пока пусто», текст и одна карточка «+» в сетке вместо кнопки", async () => {
    respond(giftsAnswer([]));
    await mount();

    expect(text()).toContain("Пока пусто");
    expect(text()).toContain("Добавьте первое желание — название и, по желанию, цену-ориентир.");
    // There is no separate «Добавить желание» button any more — only the card.
    expect(button("Добавить желание")).toBeUndefined();
    const grid = container.querySelector('[role="list"]');
    expect(grid?.querySelectorAll('[role="listitem"]')).toHaveLength(1);
    const card = addCard();
    expect(card?.getAttribute("href")).toBe("/gifts/new");
    expect(card?.getAttribute("aria-label")).toBe("Добавить желание");

    // Story 10.1: the empty wishlist offers the ghost «Посмотреть подборки» next to
    // the one primary CTA (`EXPERIENCE.md` → «Мой вишлист / Пока пусто»); the
    // earlier Review N4 note said the area was out of scope.
    expect(button("Посмотреть подборки")).toBeDefined();
    await press("Посмотреть подборки");
    expect(navigation.push).toHaveBeenCalledWith("/collections");

    navigation.navigate.mockClear();
    await pressAddCard();
    expect(navigation.navigate).toHaveBeenCalledWith("/gifts/new");
  });

  /**
   * `EXPERIENCE.md` → State Patterns → «Список не найден»: a closed gate is not an
   * empty wishlist, so the empty-state texts and the composer CTA must not appear.
   */
  it("закрытый гейт списка: «Список не найден», а не пустой вишлист", async () => {
    respond({ ok: false, code: "NOT_FOUND", message: "Wishlist not found" });
    await mount();

    expect(text()).toContain("Список не найден.");
    expect(text()).not.toContain("Пока пусто");
    expect(text()).not.toContain("Добавьте первое желание");
    expect(button("Добавить желание")).toBeUndefined();
    expect(addCard()).toBeNull();
    expect(button("Повторить")).toBeDefined();
  });

  it("старый успешный конверт not_found больше не принимается: ни пустого вишлиста, ни «Список не найден»", async () => {
    respond({ ok: true, data: { access: "not_found", gifts: [] } });
    await mount();

    expect(text()).not.toContain("Список не найден.");
    expect(text()).not.toContain("Пока пусто");
    expect(text()).not.toContain("Добавьте первое желание");
    expect(text()).toContain("Не получилось загрузить. Попробуйте ещё раз.");
    expect(button("Повторить")).toBeDefined();
  });

  it("«Повторить» из «Список не найден» перезагружает список", async () => {
    respond({ ok: false, code: "NOT_FOUND", message: "Wishlist not found" });
    await mount();

    respond(giftsAnswer([gift()]));
    await press("Повторить");

    expect(text()).toContain("Наушники");
    expect(text()).not.toContain("Список не найден.");
  });

  it("ошибка сети — сетевой текст тела и toast с повтором; после «Закрыть» toast уходит", async () => {
    respond({ ok: false, network: true });
    await mount();

    expect(text()).toContain("Не получилось загрузить. Проверьте сеть.");
    expect(text()).not.toContain("Не получилось загрузить. Попробуйте ещё раз.");
    expect(text()).toContain("Нет соединения. Попробуйте ещё раз.");
    expect(button("Повторить")).toBeDefined();

    await dismissToast();
    // Тост уходит с fade (160 мс), экран убирает его после анимации.
    await settle(300);
    expect(text()).not.toContain("Нет соединения. Попробуйте ещё раз.");
    expect(text()).toContain("Не получилось загрузить. Проверьте сеть.");
    expect(button("Повторить")).toBeDefined();
  });

  it("ошибка кода API — общее тело ошибки, а не сетевой текст", async () => {
    respond({ ok: false, code: "FORBIDDEN", message: "" });
    await mount();

    expect(text()).toContain("Нет доступа.");
    expect(text()).toContain("Не получилось загрузить. Попробуйте ещё раз.");
    expect(text()).not.toContain("Не получилось загрузить. Проверьте сеть.");
    expect(button("Повторить")).toBeDefined();
  });

  it("«Повторить» перезагружает список и показывает карточки", async () => {
    respond({ ok: false, network: true });
    await mount();
    expect(text()).not.toContain("Наушники");

    respond(giftsAnswer([gift()]));
    await press("Повторить");

    expect(text()).toContain("Наушники");
    expect(text()).not.toContain("Нет соединения. Попробуйте ещё раз.");
    expect(text()).not.toContain("Не получилось загрузить. Проверьте сеть.");
  });

  it("ответ не по контракту не рисуется и даёт общее тело ошибки и общий toast, а не сетевые", async () => {
    respond(giftsAnswer([{ ...gift(), bought: true }]));
    await mount();

    expect(text()).not.toContain("Наушники");
    expect(text()).toContain("Не получилось загрузить. Попробуйте ещё раз.");
    expect(text()).not.toContain("Не получилось загрузить. Проверьте сеть.");
    expect(text()).toContain("Не получилось. Попробуйте ещё раз.");
    expect(button("Повторить")).toBeDefined();
    expect(text()).not.toContain("Нет соединения. Попробуйте ещё раз.");
  });

  /**
   * Review m4. `pointerEvents` is a View prop: in a style object react-native-web
   * drops it, the full-width overlay then swallows touches meant for the screen.
   * The footer scrolls with the page, so the toast keeps the plain bottom offset;
   * a control under the toast stays usable.
   */
  it("toast: pointerEvents — проп, а не стиль, и кнопка под toast остаётся нажимаемой", async () => {
    respond({ ok: false, network: true });
    await mount();

    expect(text()).toContain("Нет соединения. Попробуйте ещё раз.");
    const host = container.querySelector('[data-testid="toast-host"]');
    expect(host).not.toBeNull();
    // The touch-through overlay: it takes no presses itself, the toast inside stays tappable.
    const hostStyle = getComputedStyle(host as Element);
    expect(hostStyle.pointerEvents).toBe("none");

    // The control under the toast is page content, not a sticky bar over it.
    expect(hostStyle.bottom).toBe(`${spacing["page-gutter"]}px`);

    // And the control still works while the toast is on screen.
    await press("Повторить");
    expect(listReads()).toBe(2);
  });

  /** Story 6.2: «Выйти» lives in «Профиль» now; the wishlist has no session call. */
  it("на «Моём вишлисте» нет «Выйти»: сессию завершает только «Профиль»", async () => {
    respond(giftsAnswer([]));
    await mount();

    expect(button("Выйти")).toBeUndefined();
    expect(api.apiRequest).not.toHaveBeenCalledWith("/api/v1/session", { method: "DELETE" });
    expect(store.clearSessionToken).not.toHaveBeenCalled();
  });

});

/**
 * Review m9: a returning screen must show the list as it is now. «Добавить желание»
 * pushes the composer and comes back to this route, so the refetch hangs off focus.
 */
describe("мой вишлист: возврат на экран", () => {
  it("первый показ не запрашивает список дважды", async () => {
    respond(giftsAnswer([gift()]));
    await mount();

    expect(listReads()).toBe(1);
  });

  it("возврат на экран перезапрашивает список", async () => {
    respond(giftsAnswer([gift()]));
    await mount();
    expect(listReads()).toBe(1);

    await blur();
    await refocus();

    expect(listReads()).toBe(2);
  });

  it("новые данные после возврата заменяют старые", async () => {
    respond(giftsAnswer([gift()]));
    await mount();
    expect(text()).toContain("Наушники");

    await blur();
    respond(giftsAnswer([gift({ id: "g2", title: "Свитер" })]));
    await refocus();

    expect(text()).toContain("Свитер");
    expect(text()).not.toContain("Наушники");
  });

  it("тихое обновление не показывает skeleton: карточки остаются на месте", async () => {
    respond(giftsAnswer([gift()]));
    await mount();

    await blur();
    // The refresh has not answered yet: the screen must keep the list it already shows.
    api.apiRequest.mockImplementation((path: string) =>
      path === "/api/v1/me" ? Promise.resolve({ ok: true, data: user }) : new Promise(() => {}),
    );
    await refocus();

    expect(listReads()).toBe(2);
    expect(container.querySelectorAll('[data-testid="wish-card-skeleton"]')).toHaveLength(0);
    expect(text()).not.toContain("Загружаем вишлист");
    expect(text()).toContain("Наушники");
    expect(button("Повторить")).toBeUndefined();
  });

  /**
   * Review m9 follow-up: a silent refresh that fails must not throw away the list the
   * person is reading. The failure is reported by the toast alone; the retry view is
   * reserved for a first load and for «Повторить» (both run from the skeleton).
   */
  it("обрыв сети при обновлении после возврата: карточки остаются, только toast", async () => {
    respond(giftsAnswer([gift()]));
    await mount();
    expect(text()).toContain("Наушники");

    await blur();
    respond({ ok: false, network: true });
    await refocus();

    expect(listReads()).toBe(2);
    expect(text()).toContain("Наушники");
    expect(text()).not.toContain("Не получилось загрузить. Проверьте сеть.");
    expect(button("Повторить")).toBeUndefined();
    expect(text()).toContain("Нет соединения. Попробуйте ещё раз.");
  });

  it("ответ не по контракту после возврата: карточки остаются, общий toast", async () => {
    respond(giftsAnswer([gift()]));
    await mount();
    expect(text()).toContain("Наушники");

    await blur();
    respond(giftsAnswer([{ ...gift(), bought: true }]));
    await refocus();

    expect(text()).toContain("Наушники");
    expect(text()).not.toContain("Не получилось загрузить. Попробуйте ещё раз.");
    expect(text()).toContain("Не получилось. Попробуйте ещё раз.");
    expect(text()).not.toContain("Нет соединения. Попробуйте ещё раз.");
  });

  it("ошибка кода API после возврата: карточки остаются, toast с текстом кода", async () => {
    respond(giftsAnswer([gift()]));
    await mount();
    expect(text()).toContain("Наушники");

    await blur();
    respond({ ok: false, code: "FORBIDDEN", message: "" });
    await refocus();

    expect(text()).toContain("Наушники");
    expect(text()).toContain("Нет доступа.");
    expect(text()).not.toContain("Не получилось загрузить. Попробуйте ещё раз.");
    expect(button("Повторить")).toBeUndefined();
  });

  it("ответ обновления, пришедший после ухода с экрана, данные не меняет", async () => {
    respond(giftsAnswer([gift()]));
    await mount();

    await blur();
    let answer: (value: unknown) => void = function pendingAnswer() {};
    api.apiRequest.mockImplementation((path: string) =>
      path === "/api/v1/me"
        ? Promise.resolve({ ok: true, data: user })
        : new Promise((resolve) => {
            answer = resolve;
          }),
    );
    await refocus();
    await blur();
    await act(async () => {
      answer(giftsAnswer([gift({ id: "g2", title: "Свитер" })]));
    });

    expect(text()).toContain("Наушники");
    expect(text()).not.toContain("Свитер");
  });
});

/**
 * Story 2.2: the create screen unmounts on the way back, so it hands its «Добавлено в
 * вишлист» notice over in `?toast=gift_created` (the same hand-over the login screen
 * gets in `?reason=`). The list shows it once and drops the param, so a refocus — and
 * the refetch that comes with it — never replays it.
 */
describe("мой вишлист: весточка от формы создания", () => {
  it("показывает «Добавлено в вишлист» из параметра и гасит параметр", async () => {
    search.params = { toast: "gift_created" };
    respond(giftsAnswer([gift()]));
    await mount();

    expect(text()).toContain("Добавлено в вишлист");
    // The list is loaded behind the toast, as usual.
    expect(text()).toContain("Наушники");
    // One-shot: the param is cleared right away (expo-router drops `undefined` keys).
    expect(navigation.setParams).toHaveBeenCalledWith({ toast: undefined });
  });

  it("вторая весточка в той же сессии списка снова показывает подтверждение", async () => {
    search.params = { toast: "gift_created" };
    respond(giftsAnswer([gift()]));
    await mount();

    expect(text()).toContain("Добавлено в вишлист");
    expect(navigation.setParams).toHaveBeenCalledWith({ toast: undefined });

    // `setParams({ toast: undefined })` drops the param (expo-router does) and the
    // screen re-renders on «Закрыть»: the notice and its value are both gone.
    search.params = {};
    await dismissToast();
    // Тост уходит с fade (160 мс) — подтверждение исчезает после анимации.
    await settle(300);
    expect(text()).not.toContain("Добавлено в вишлист");

    // A second trip to the composer hands the same notice over again.
    await blur();
    search.params = { toast: "gift_created" };
    await refocus();

    expect(text()).toContain("Добавлено в вишлист");
    expect(navigation.setParams).toHaveBeenCalledTimes(2);
  });

  it("после «Закрыть» и возврата на экран подтверждение не повторяется", async () => {
    search.params = { toast: "gift_created" };
    respond(giftsAnswer([gift()]));
    await mount();

    await dismissToast();
    // Тост уходит с fade (160 мс) — подтверждение исчезает после анимации.
    await settle(300);
    expect(text()).not.toContain("Добавлено в вишлист");

    await blur();
    await refocus();

    expect(listReads()).toBe(2);
    expect(text()).not.toContain("Добавлено в вишлист");
  });

  it("без параметра подтверждения нет и параметр не трогается", async () => {
    respond(giftsAnswer([gift()]));
    await mount();

    expect(text()).not.toContain("Добавлено в вишлист");
    expect(navigation.setParams).not.toHaveBeenCalled();
  });
});

/**
 * Story 2.2: the edit screen hands its «Изменения сохранены.» notice over the same
 * way in `?toast=gift_updated`. The list shows it once, as an info toast, and drops
 * the param, so neither a refocus nor the refetch that comes with it replays it.
 */
describe("мой вишлист: весточка от формы редактирования", () => {
  it("показывает «Изменения сохранены.» из параметра и гасит параметр", async () => {
    search.params = { toast: "gift_updated" };
    respond(giftsAnswer([gift()]));
    await mount();

    expect(text()).toContain("Изменения сохранены.");
    // The list is loaded behind the toast, as usual.
    expect(text()).toContain("Наушники");
    // One-shot: the param is cleared right away (expo-router drops `undefined` keys).
    expect(navigation.setParams).toHaveBeenCalledWith({ toast: undefined });
  });

  it("после «Закрыть» и возврата на экран подтверждение не повторяется", async () => {
    search.params = { toast: "gift_updated" };
    respond(giftsAnswer([gift()]));
    await mount();

    await dismissToast();
    // Тост уходит с fade (160 мс) — подтверждение исчезает после анимации.
    await settle(300);
    expect(text()).not.toContain("Изменения сохранены.");

    await blur();
    await refocus();

    expect(listReads()).toBe(2);
    expect(text()).not.toContain("Изменения сохранены.");
  });

  it("незнакомый параметр toast ничего не показывает и не трогает параметр", async () => {
    search.params = { toast: "gift_removed" };
    respond(giftsAnswer([gift()]));
    await mount();

    expect(text()).not.toContain("Изменения сохранены.");
    expect(text()).not.toContain("Добавлено в вишлист");
    expect(navigation.setParams).not.toHaveBeenCalled();
  });
});

/**
 * Story 2.3: the edit screen hands «Желание удалено.» over in
 * `?toast=gift_deleted`, the same one-shot hand-over the other form screens use.
 */
describe("мой вишлист: весточка об удалении", () => {
  it("показывает «Желание удалено.» из параметра и гасит параметр", async () => {
    search.params = { toast: "gift_deleted" };
    respond(giftsAnswer([gift()]));
    await mount();

    expect(text()).toContain("Желание удалено.");
    expect(navigation.setParams).toHaveBeenCalledWith({ toast: undefined });
  });
});

/**
 * D-49 (CLE-124): the owner gets no sign of a reservation — no pill, no holder
 * name, no phase label, and no release action, even if a stale response still
 * carries `status: "RESERVED"`, `reservedBy` and `ownerAction`.
 */
describe("мой вишлист: у владельца нет признаков брони", () => {
  const holder = { id: "u2", nick: "oleg", displayName: "Олег" };
  const forbidden = [
    "Забронирован",
    "Берёт",
    "Срок брони истёк",
    "Ждёт вашего подтверждения",
    "Получил",
    "Не получал, оставить бронь",
  ];

  async function expectNoReservation(textOnScreen: string) {
    for (const label of forbidden) {
      expect(textOnScreen, `«${label}» не должен встречаться`).not.toContain(label);
    }
  }

  it("карточка из старого ответа: без статуса, имени, полосы и «Снять бронь»", async () => {
    respond(
      giftsAnswer([
        gift({
          status: "RESERVED",
          reservedBy: holder,
          ownerAction: "EXPIRED_NO_REPLY",
        }),
      ]),
    );
    await mount();

    expect(text()).not.toContain("Открыт");
    expect(text()).not.toContain("Забронирован");
    await expectNoReservation(text());
    expect(text()).not.toContain("Снять бронь");
    expect(container.querySelector("[data-testid='owner-action-label']")).toBeNull();
  });

  it("карточка из старого ответа: ни факта брони, ни «Снять бронь», ссылка ведёт на страницу", async () => {
    respond(
      giftsAnswer([
        gift({
          status: "RESERVED",
          reservedBy: holder,
          ownerAction: "CONFIRM_GIVEN",
          reservationLabel: "BOUGHT",
        }),
      ]),
    );
    await mount();

    expect(text()).not.toContain("Открыт");
    await expectNoReservation(text());
    expect(text()).not.toContain("Снять бронь");
    // The card reads as open, and the page it links to has no reservation either:
    // that is `gift-detail-screen.test` (AD-15 (14)).
    const card = container.querySelector(
      '[role="listitem"]:not([data-testid="wishlist-add-card"]) [role="link"]',
    ) as HTMLElement;
    expect(card.getAttribute("aria-label")).not.toContain("Забронирован");
  });
});

describe("мой вишлист: архив", () => {
  const archived = gift({
    id: "g-old",
    title: "Плед",
    archivedAt: "2026-01-02T00:00:00.000Z",
    tags: [{ catalogId: "dream", label: "мечта" }],
  });

  function answerList() {
    return {
      ok: true,
      data: { access: "gifts", gifts: [], archived: [archived], publicToken: "tok-1" },
    };
  }

  async function expandArchive() {
    await press("Архив (1)");
  }

  /** The ⋯ of the archived card is an icon button, so it has no text to press. */
  async function openArchiveMenu() {
    const target = container.querySelector<HTMLElement>(
      '[data-testid="wishlist-archive-menu-g-old"]',
    );
    expect(target, "⋯ архивного желания").not.toBeNull();
    await act(async () => {
      target?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle(10);
  }

  it("прячет карточки, пока секция свёрнута, и возвращает желание", async () => {
    const restored = { ...archived, archivedAt: null, expiresOn: null };
    api.apiRequest.mockImplementation((path: string, init?: { method?: string }) => {
      if (path === "/api/v1/me") return Promise.resolve({ ok: true, data: user });
      if (init?.method === "POST" && String(path).endsWith("/restore")) {
        return Promise.resolve({ ok: true, data: restored });
      }
      return Promise.resolve(answerList());
    });
    await mount();

    expect(text()).toContain("Архив (1)");
    expect(text()).not.toContain("Плед");

    await expandArchive();
    expect(text()).toContain("Плед");

    await openArchiveMenu();
    await press("Вернуть в вишлист");
    await press("Сохранить");

    expect(text()).not.toContain("Архив (1)");
    expect(text()).toContain("Плед");
    const restoreCall = api.apiRequest.mock.calls.find(
      (call) => call[1]?.method === "POST" && String(call[0]).endsWith("/restore"),
    );
    expect(restoreCall?.[1]?.body).toEqual({ expiresOn: null });
  });

  async function pressCopy() {
    const dialog = dialogElement();
    const copyButton = controls(dialog as HTMLElement).find(function isCopy(node) {
      return (node.textContent ?? "").includes("Скопировать");
    });
    expect(copyButton).toBeDefined();
    await act(async () => {
      copyButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle(10);
  }

  /** After a restore call the server's list is `afterTotal` big (none left when absent). */
  function answerRestore(restoreAnswer: unknown, total?: number, afterTotal?: number) {
    let restoreCalled = false;
    api.apiRequest.mockImplementation((path: string, init?: { method?: string }) => {
      if (path === "/api/v1/me") return Promise.resolve({ ok: true, data: user });
      if (init?.method === "POST" && String(path).endsWith("/restore")) {
        restoreCalled = true;
        return Promise.resolve(restoreAnswer);
      }
      if (restoreCalled) {
        return Promise.resolve({
          ok: true,
          data: {
            access: "gifts",
            gifts: [],
            archived: afterTotal === undefined ? [] : [archived],
            ...(afterTotal === undefined ? {} : { archivedTotal: afterTotal }),
            publicToken: "tok-1",
          },
        });
      }
      const answer = answerList();
      return Promise.resolve(
        total === undefined ? answer : { ...answer, data: { ...answer.data, archivedTotal: total } },
      );
    });
  }

  it("подпись секции берёт полный счёт архива, а не длину страницы", async () => {
    answerRestore({ ok: false, network: true }, 130);
    await mount();
    expect(text()).toContain("Архив (130)");
  });

  it("restore NOT_FOUND убирает карточку, закрывает диалог и показывает тост", async () => {
    answerRestore({ ok: false, code: "NOT_FOUND", message: "" });
    await mount();
    await expandArchive();
    await openArchiveMenu();
    await press("Вернуть в вишлист");
    await press("Сохранить");

    expect(dialogElement()).toBeNull();
    expect(text()).not.toContain("Архив");
    expect(text()).not.toContain("Плед");
    expect(text()).toContain("Не найдено.");
  });

  it("restore UNAUTHENTICATED завершает сессию, как правка", async () => {
    answerRestore({ ok: false, code: "UNAUTHENTICATED", message: "" });
    await mount();
    await expandArchive();
    await openArchiveMenu();
    await press("Вернуть в вишлист");
    await press("Сохранить");

    expect(store.clearSessionToken).toHaveBeenCalled();
  });

  it("на шаге даты «Назад» возвращает к выбору действия", async () => {
    answerRestore({ ok: false, network: true });
    await mount();
    await expandArchive();
    await openArchiveMenu();
    await press("Вернуть в вишлист");
    expect(text()).toContain("Сохранить");

    await press("Назад");
    expect(text()).toContain("Скопировать");
    expect(text()).not.toContain("Сохранить");
  });

  it("с полным счётом 130 подпись становится 129 после restore", async () => {
    const restored = { ...archived, archivedAt: null, expiresOn: null };
    answerRestore({ ok: true, data: restored }, 130);
    await mount();
    await press("Архив (130)");
    await openArchiveMenu();
    await press("Вернуть в вишлист");
    await press("Сохранить");
    expect(text()).toContain("Архив (129)");
  });

  it("с полным счётом 130 подпись становится 129 и после restore NOT_FOUND", async () => {
    answerRestore({ ok: false, code: "NOT_FOUND", message: "" }, 130, 129);
    await mount();
    await press("Архив (130)");
    await openArchiveMenu();
    await press("Вернуть в вишлист");
    await press("Сохранить");
    expect(text()).toContain("Архив (129)");
  });

  it("restore NOT_FOUND перечитывает список", async () => {
    answerRestore({ ok: false, code: "NOT_FOUND", message: "" });
    await mount();
    const before = api.apiRequest.mock.calls.filter(([path]) => path === "/api/v1/me/gifts").length;
    await expandArchive();
    await openArchiveMenu();
    await press("Вернуть в вишлист");
    await press("Сохранить");
    const after = api.apiRequest.mock.calls.filter(([path]) => path === "/api/v1/me/gifts").length;
    expect(after).toBeGreaterThan(before);
  });

  it("copy UNAUTHENTICATED завершает сессию", async () => {
    api.apiRequest.mockImplementation((path: string, init?: { method?: string }) => {
      if (path === "/api/v1/me") return Promise.resolve({ ok: true, data: user });
      if (init?.method === "POST" && path === "/api/v1/me/gifts") {
        return Promise.resolve({ ok: false, code: "UNAUTHENTICATED", message: "" });
      }
      return Promise.resolve(answerList());
    });
    await mount();
    await expandArchive();
    await openArchiveMenu();
    await pressCopy();

    expect(store.clearSessionToken).toHaveBeenCalled();
  });

  it("«Назад» сбрасывает показанную ошибку даты", async () => {
    answerRestore({ ok: false, code: "VALIDATION", field: "expiresOn", message: "" });
    await mount();
    await expandArchive();
    await openArchiveMenu();
    await press("Вернуть в вишлист");
    await press("Сохранить");
    expect(text()).toContain("Выберите сегодняшнюю дату или более позднюю.");

    await press("Назад");
    await press("Вернуть в вишлист");
    expect(text()).not.toContain("Выберите сегодняшнюю дату или более позднюю.");
  });

  it("«Вернуть в вишлист» заблокирована, пока copy в полёте", async () => {
    let finish: (value: unknown) => void = () => undefined;
    api.apiRequest.mockImplementation((path: string, init?: { method?: string }) => {
      if (path === "/api/v1/me") return Promise.resolve({ ok: true, data: user });
      if (init?.method === "POST" && path === "/api/v1/me/gifts") {
        return new Promise((resolve) => {
          finish = resolve;
        });
      }
      return Promise.resolve(answerList());
    });
    await mount();
    await expandArchive();
    await openArchiveMenu();
    await pressCopy();

    expect(button("Вернуть в вишлист")?.getAttribute("aria-disabled")).toBe("true");
    await act(async () => {
      finish({ ok: false, network: true });
    });
  });

  it("копирует желание без даты и оставляет архивную строку", async () => {
    const copy = gift({ id: "g-copy", title: "Плед" });
    api.apiRequest.mockImplementation((path: string, init?: { method?: string }) => {
      if (path === "/api/v1/me") return Promise.resolve({ ok: true, data: user });
      if (init?.method === "POST" && path === "/api/v1/me/gifts") {
        return Promise.resolve({ ok: true, data: copy });
      }
      return Promise.resolve(answerList());
    });
    await mount();
    await expandArchive();
    await openArchiveMenu();
    const dialog = dialogElement();
    expect(dialog).not.toBeNull();
    const copyButton = controls(dialog as HTMLElement).find(function isCopy(node) {
      return (node.textContent ?? "").includes("Скопировать");
    });
    expect(copyButton).toBeDefined();
    await act(async () => {
      copyButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle(10);

    const createCall = api.apiRequest.mock.calls.find(
      (call) => call[1]?.method === "POST" && call[0] === "/api/v1/me/gifts",
    );
    expect(createCall?.[1]?.body).toEqual({
      title: "Плед",
      description: null,
      linkUrl: null,
      priceAmount: 250000,
      priceCurrency: "RUB",
      visibility: "PUBLIC",
      quantity: "SINGLE",
      tags: [{ catalogId: "dream" }],
    });
    expect(text()).toContain("Архив (1)");
    expect(text()).toContain("Добавлено в вишлист");
  });
});

/**
 * D-84 п. 18: the main screen lays itself out with Tamagui media clauses — the page
 * gutter is `$page-gutter medium:$page-gutter-lg`, and the card grid is a real CSS
 * grid (`CardGridList`): two columns up to `bp-expanded`, three from it, every card
 * on the whole width of its cell. No pixel width is computed in JS, so a resize can
 * never make the last card of a row jump; the loading skeleton stands in the same grid.
 *
 * Widths come from the CSS Tamagui actually generated (see `@/test/tamagui-css`), not
 * from a browser layout: real rendering on a phone and in a browser is a manual check.
 */
describe("D-84 п. 18: главный экран на медиа-пропсах", () => {
  /** Four wishes, as the coordinator's mock: three statuses, two visibilities, one tag. */
  const board: GiftCard[] = [
    gift({ id: "g1", title: "Наушники", tags: [{ catalogId: "tag_dream", label: "мечта" }] }),
    gift({
      id: "g2",
      title: "Свитер",
      priceAmount: 1050,
      priceCurrency: "BYN",
      visibility: "FRIENDS",
      status: "RESERVED",
      reservedBy: { id: "u2", nick: "oleg", displayName: "Олег" },
    }),
    gift({
      id: "g3",
      title: "Книга",
      priceAmount: null,
      priceCurrency: null,
      visibility: "SECRET",
      status: "CLOSED",
    }),
    gift({ id: "g4", title: "Плед", quantity: "UNLIMITED" }),
  ];

  /** The first wish card of the grid; it fills its cell (`width: 100%`). */
  function gridCard(): HTMLElement {
    const node = container.querySelector<HTMLElement>(
      '[role="list"] [role="listitem"]:not([data-testid="wishlist-add-card"])',
    );
    expect(node, "карточка желания").not.toBeNull();
    return node as HTMLElement;
  }

  /** The grid element itself: the `role="list"` around the cards. */
  function grid(): HTMLElement {
    const node = container.querySelector<HTMLElement>('[role="list"]');
    expect(node, "сетка желаний").not.toBeNull();
    return node as HTMLElement;
  }

  /** The number of tracks of a `grid-template-columns` value (`repeat(N, …)`). */
  function columnsOf(element: Element, width: number): number | undefined {
    const value = paintedValue(element, "grid-template-columns", width);
    const found = value?.match(/repeat\(\s*(\d+)\s*,/);
    return found == null ? undefined : Number(found[1]);
  }

  /**
   * Mounts the screen as a browser at `width` would: the `resize` event makes
   * react-native-web's `useWindowDimensions` deliver the new value — the very hook
   * the screen keeps for the grid.
   */
  async function mountAt(width: number, answer: unknown = giftsAnswer(board)) {
    await setViewportWidth(width);
    respond(answer);
    await mount();
  }

  /** Replaces the mounted screen with a fresh one at another width. */
  async function remountAt(width: number, answer: unknown = giftsAnswer(board)) {
    await act(async () => root.unmount());
    root = createRoot(container);
    await mountAt(width, answer);
  }

  it.each([360, 600, 1024, 1280])(
    "ширина %ipx: карточка на всю ячейку, сетка без пиксельной ширины",
    async (width) => {
      await mountAt(width);

      expect(paintedValue(gridCard(), "width", width)).toBe("100%");
    },
  );

  it.each([
    { width: 360, columns: 2 },
    { width: 599, columns: 2 },
    { width: 600, columns: 2 },
    { width: 1023, columns: 2 },
    { width: 1024, columns: 3 },
    { width: 1280, columns: 3 },
  ])(
    "ширина $width px: $columns колонки по медиа-правилу, карточка на всю ячейку",
    async ({ width, columns }) => {
      await mountAt(width);

      expect(columnsOf(grid(), width)).toBe(columns);
      // The card fills the grid cell: no pixel width comes from JS.
      expect(paintedValue(gridCard(), "width", width)).toBe("100%");
    },
  );

  /**
   * The point of the CSS grid: between the breakpoints nothing changes, so a smooth
   * resize cannot add or remove a row while the cards still fit.
   */
  it("на ширинах 359…1440 число колонок меняется только на bp-expanded", async () => {
    await mountAt(360);
    const rules = declarationsFor(grid(), "grid-template-columns");
    const transitions: number[] = [];

    function columnsAtWidth(width: number): number {
      let columns = 0;
      for (const rule of rules) {
        if (rule.minWidth !== null && width < rule.minWidth) continue;
        columns = Number(/repeat\(\s*(\d+)\s*,/.exec(rule.value)?.[1] ?? 0);
      }
      return columns;
    }

    let previous = columnsAtWidth(359);
    for (let width = 360; width <= 1440; width += 1) {
      const current = columnsAtWidth(width);
      if (current !== previous) transitions.push(width);
      previous = current;
    }

    expect(transitions).toEqual([breakpoints.expanded]);
  });

  it("skeleton загрузки стоит в той же сетке и не получает пиксельной ширины", async () => {
    await mountAt(1024, new Promise(() => {}));

    const skeleton = container.querySelector<HTMLElement>('[data-testid="wish-card-skeleton"]');
    expect(skeleton).not.toBeNull();
    expect(paintedValue(skeleton as Element, "width", 1024)).toBe("100%");

    const region = container.querySelector<HTMLElement>('[data-testid="my-wishlist-loading"]');
    expect(region, "область загрузки").not.toBeNull();
    expect(paintedValue(region as Element, "display", 1024)).toBe("grid");
    expect(columnsOf(region as Element, 1024)).toBe(3);
  });

  it("список отрисован: сетка из трёх желаний, «Получено (1)» и теги", async () => {
    await mountAt(1024);

    expect(container.querySelector('[data-testid="wishlist-content"]')).not.toBeNull();
    // Story 5.3: the closed wish is not in the active grid until «Получено (1)» opens.
    // D-84 п. 14: the first cell is the «+» card, so three wishes make four cells.
    expect(container.querySelectorAll('[role="list"] [role="listitem"]')).toHaveLength(4);
    expect(text()).toContain("Получено (1)");
    expect(text()).toContain("мечта");
  });

  it("отступы и gap контента — токены $2 и $grid-gap с прежними px", async () => {
    await mountAt(1024);
    const body = findByPaint(container, "padding-top", "2");

    expect(body, "контент списка").toBeDefined();
    expect(paintedValue(body as Element, "padding-top", 360)).toBe("var(--t-space-2)");
    expect(paintedSpace(body as Element, "padding-top", 360)).toBe(spacing["grid-gap"] / 2);
    expect(paintedSpace(body as Element, "gap", 360)).toBe(spacing["grid-gap"]);
  });

  it("ширина карточки — 100% на любой ширине окна: ни пикселей, ни дроби", async () => {
    await mountAt(600);
    expect(paintedValue(gridCard(), "width", 600)).toBe("100%");

    await remountAt(1280);
    expect(paintedValue(gridCard(), "width", 1280)).toBe("100%");
  });
});

/**
 * Story 5.3 (FR-32, D-43): владелец отмечает желание полученным, отменяет это в
 * окне, копирует и удаляет закрытое; закрытые карточки лежат в свёрнутой секции
 * «Получено (N)» перед архивом. Окно отмены задаёт сервер (`undoUntil`), клиент
 * только считает остаток.
 */
describe("мой вишлист: закрытие желания", () => {
  function inMinutes(minutes: number): string {
    return new Date(Date.now() + minutes * 60_000).toISOString();
  }

  function past(): string {
    return new Date(Date.now() - 60_000).toISOString();
  }

  function closedGift(overrides: Partial<GiftCard> = {}): GiftCard {
    return gift({ id: "g2", title: "Свитер", status: "CLOSED", undoUntil: inMinutes(5), ...overrides });
  }

  /** The list, the single read and the four write routes of this story. */
  function respondClose(handlers: {
    cards: () => GiftCard[];
    archived?: () => GiftCard[];
    close?: () => unknown;
    undo?: () => unknown;
    remove?: () => unknown;
    create?: () => unknown;
  }) {
    api.apiRequest.mockImplementation(function answer(path: string, init?: { method?: string }) {
      const method = init?.method ?? "GET";
      if (path === "/api/v1/me") return Promise.resolve({ ok: true, data: user });
      if (path === "/api/v1/me/gifts") {
        if (method === "POST") {
          return Promise.resolve(
            handlers.create ? handlers.create() : { ok: false, code: "CONFLICT", message: "" },
          );
        }
        return Promise.resolve({
          ok: true,
          data: {
            access: "gifts",
            gifts: handlers.cards(),
            archived: handlers.archived ? handlers.archived() : [],
            publicToken: "tok-1",
          },
        });
      }
      if (path === "/api/v1/me/gifts/g1/close" && method === "POST") {
        return Promise.resolve(handlers.close ? handlers.close() : { ok: false, code: "CONFLICT", message: "" });
      }
      if (path === "/api/v1/me/gifts/g1/undo-close" && method === "POST") {
        return Promise.resolve(handlers.undo ? handlers.undo() : { ok: false, code: "CONFLICT", message: "" });
      }
      if (path === "/api/v1/me/gifts/g2/undo-close" && method === "POST") {
        return Promise.resolve(handlers.undo ? handlers.undo() : { ok: false, code: "CONFLICT", message: "" });
      }
      if (path === "/api/v1/me/gifts/g1") {
        if (method === "DELETE") {
          return Promise.resolve(handlers.remove ? handlers.remove() : { ok: false, code: "CONFLICT", message: "" });
        }
        const card = handlers.cards().find(function sameId(item) {
          return item.id === "g1";
        });
        return Promise.resolve(
          card ? { ok: true, data: card } : { ok: false, code: "NOT_FOUND", message: "" },
        );
      }
      if (path === "/api/v1/me/gifts/g2") {
        if (method === "DELETE") {
          return Promise.resolve(handlers.remove ? handlers.remove() : { ok: false, code: "CONFLICT", message: "" });
        }
        const card = handlers.cards().find(function sameId(item) {
          return item.id === "g2";
        });
        return Promise.resolve(
          card ? { ok: true, data: card } : { ok: false, code: "NOT_FOUND", message: "" },
        );
      }
      return Promise.resolve({ ok: false, code: "NOT_FOUND", message: "" });
    });
  }

  function callsTo(suffix: string, method?: string): unknown[][] {
    return api.apiRequest.mock.calls.filter(
      ([path, init]) =>
        String(path).endsWith(suffix) &&
        (method === undefined || (init as { method?: string } | undefined)?.method === method),
    );
  }

  function listReadsNow(): number {
    return api.apiRequest.mock.calls.filter(([path]) => path === "/api/v1/me/gifts").length;
  }

  async function pressTestId(testID: string) {
    const target = container.querySelector<HTMLElement>(`[data-testid="${testID}"]`);
    expect(target, testID).not.toBeNull();
    await act(async () => {
      target?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle(10);
  }

  async function pressInDialog(label: string) {
    const target = Array.from(
      dialogElement()?.querySelectorAll<HTMLElement>('button, [role="button"]') ?? [],
    ).find((node) => (node.textContent ?? "").includes(label));
    expect(target, `кнопка «${label}» в слое`).toBeDefined();
    await act(async () => {
      target?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle(10);
  }

  async function pressToastAction(label: string) {
    const target = container.querySelector<HTMLElement>(`[aria-label="${label}"]`);
    expect(target, `действие тоста «${label}»`).not.toBeNull();
    await act(async () => {
      target?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle(10);
  }

  /** The card of the closed wish: expand «Получено» first. */
  async function openClosedMenu(closedTitle = "Получено (1)") {
    await press(closedTitle);
    await pressTestId("wishlist-card-menu-g2");
    await settle();
  }

  it("⋯ открытого желания: подтверждение «Подарок «Y» получен?», POST close, тост и фокус на «Отменить»", async () => {
    let cards: GiftCard[] = [gift()];
    respondClose({
      cards: () => cards,
      close: function close() {
        cards = [gift({ status: "CLOSED", undoUntil: inMinutes(10) })];
        return { ok: true, data: cards[0] };
      },
    });
    await mount();

    await pressTestId("wishlist-card-menu-g1");
    await settle();
    // Story 6.4: the ⋯ says its dialog is open, and its name carries the wish.
    const menu = container.querySelector<HTMLElement>('[data-testid="wishlist-card-menu-g1"]');
    expect(menu?.getAttribute("aria-expanded")).toBe("true");
    expect(menu?.getAttribute("aria-label")).toBe("Меню: Наушники");
    expect(dialogElement()?.textContent).toContain("Отметить полученным");
    await pressInDialog("Отметить полученным");
    // The menu leaves the tree first, then the confirmation opens.
    await settle(300);

    expect(dialogElement()?.textContent).toContain("Подарок «Наушники» получен?");
    expect(dialogElement()?.textContent).not.toContain("Бронь будет закрыта");
    expect(dialogElement()?.querySelector('[role="alertdialog"]')).toBeNull();
    expect(dialogElement()?.getAttribute("role")).toBe("alertdialog");

    await pressInDialog("Подтвердить");
    await settle(300);

    expect(callsTo("/close", "POST")).toHaveLength(1);
    expect(dialogElement()).toBeNull();
    expect(text()).toContain("Отмечено полученным");
    expect(text()).toContain("Отменить");
    // `DESIGN.md` → «Куда уходит фокус», пункт «а».
    expect(document.activeElement?.textContent).toBe("Отменить");
  });

  it("забронированное желание: то же подтверждение без брони", async () => {
    respondClose({
      cards: () => [
        gift({
          status: "RESERVED",
          reservedBy: { id: "u2", nick: "oleg", displayName: "Олег" },
        }),
      ],
      close: () => ({ ok: true, data: gift({ status: "CLOSED", undoUntil: inMinutes(10) }) }),
    });
    await mount();

    await pressTestId("wishlist-card-menu-g1");
    await settle();
    await pressInDialog("Отметить полученным");
    await settle(300);

    const confirm = dialogElement()?.textContent ?? "";
    expect(confirm).toContain("Подарок «Наушники» получен?");
    expect(confirm).not.toContain("Бронь");
    expect(confirm).not.toContain("бронировавший");
  });

  it("«Отметить полученным» есть в ⋯ карточки после ухода окна подробностей", async () => {
    let cards: GiftCard[] = [gift()];
    respondClose({
      cards: () => cards,
      close: function close() {
        cards = [gift({ status: "CLOSED", undoUntil: inMinutes(10) })];
        return { ok: true, data: cards[0] };
      },
    });
    await mount();

    // The card itself only goes to the page; the owner's action stays in the ⋯.
    await pressTestId("wishlist-card-menu-g1");
    await settle();
    await pressInDialog("Отметить полученным");
    await settle(300);
    await pressInDialog("Подтвердить");
    await settle(300);

    expect(callsTo("/close", "POST")).toHaveLength(1);
    expect(dialogElement()).toBeNull();
    expect(text()).toContain("Отмечено полученным");
  });

  it("«Отменить» в тосте возвращает желание в открытые без второго тоста", async () => {
    let cards: GiftCard[] = [gift()];
    respondClose({
      cards: () => cards,
      close: function close() {
        cards = [gift({ status: "CLOSED", undoUntil: inMinutes(10) })];
        return { ok: true, data: cards[0] };
      },
      undo: function undo() {
        cards = [gift()];
        return { ok: true, data: cards[0] };
      },
    });
    await mount();
    const readsBefore = listReadsNow();

    await pressTestId("wishlist-card-menu-g1");
    await settle();
    await pressInDialog("Отметить полученным");
    await settle(300);
    await pressInDialog("Подтвердить");
    await settle(300);

    await pressToastAction("Отменить");
    await settle(300);

    expect(callsTo("/undo-close", "POST")).toHaveLength(1);
    expect(listReadsNow()).toBeGreaterThan(readsBefore + 1);
    expect(text()).not.toContain("Отмечено полученным");
    expect(text()).not.toContain("Время на отмену вышло");
  });

  it("поздняя отмена: тост «Время на отмену вышло» и перечитывание списка", async () => {
    let cards: GiftCard[] = [gift()];
    respondClose({
      cards: () => cards,
      close: function close() {
        cards = [gift({ status: "CLOSED", undoUntil: inMinutes(10) })];
        return { ok: true, data: cards[0] };
      },
      undo: () => ({
        ok: false,
        code: "CONFLICT",
        reason: "UNDO_WINDOW_EXPIRED",
        message: "Undo window expired",
      }),
    });
    await mount();

    await pressTestId("wishlist-card-menu-g1");
    await settle();
    await pressInDialog("Отметить полученным");
    await settle(300);
    await pressInDialog("Подтвердить");
    await settle(300);
    const readsBefore = listReadsNow();

    await pressToastAction("Отменить");
    await settle(300);

    expect(text()).toContain("Время на отмену вышло");
    expect(listReadsNow()).toBeGreaterThan(readsBefore);
  });

  it("сеть при закрытии: тост общей фразой, подтверждение остаётся", async () => {
    respondClose({ cards: () => [gift()], close: () => ({ ok: false, network: true }) });
    await mount();

    await pressTestId("wishlist-card-menu-g1");
    await settle();
    await pressInDialog("Отметить полученным");
    await settle(300);
    await pressInDialog("Подтвердить");
    await settle(300);

    expect(text()).toContain("Нет соединения. Попробуйте ещё раз.");
    expect(dialogElement()?.textContent).toContain("Подарок «Наушники» получен?");
    expect(text()).not.toContain("Отмечено полученным");
  });

  it("«Получено (1)» свёрнута и стоит перед «Архив (1)»; архивная закрытая не считается", async () => {
    const archivedClosed = gift({
      id: "g3",
      title: "Шарф",
      status: "CLOSED",
      archivedAt: "2026-11-01T00:00:00.000Z",
      undoUntil: inMinutes(5),
    });
    respondClose({
      cards: () => [
        gift(),
        gift({ id: "g2", title: "Свитер", status: "CLOSED", undoUntil: inMinutes(5) }),
      ],
      archived: () => [archivedClosed],
    });
    await mount();

    expect(text()).toContain("Получено (1)");
    expect(text()).not.toContain("Свитер");
    expect(text()).toContain("Архив (1)");

    const closedToggle = container.querySelector('[data-testid="wishlist-closed-toggle"]');
    const archiveToggle = container.querySelector('[data-testid="wishlist-archive-toggle"]');
    expect(closedToggle).not.toBeNull();
    expect(archiveToggle).not.toBeNull();
    expect(
      closedToggle?.compareDocumentPosition(archiveToggle as Node) !== undefined &&
        ((closedToggle as Node).compareDocumentPosition(archiveToggle as Node) &
          Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
    ).toBeTruthy();

    await press("Получено (1)");
    expect(text()).toContain("Свитер");
    // The archived closed wish lives only in the archive, not in «Получено».
    expect(text()).not.toContain("Шарф");
  });

  it("⋯ закрытого в окне: «Вернуть в открытые · ещё 5 мин» возвращает без тоста", async () => {
    let cards: GiftCard[] = [closedGift()];
    respondClose({
      cards: () => cards,
      undo: function undo() {
        cards = [gift({ id: "g2", title: "Свитер" })];
        return { ok: true, data: cards[0] };
      },
    });
    await mount();
    await openClosedMenu();

    expect(dialogElement()?.textContent).toContain("Вернуть в открытые · ещё 5 мин");
    await pressInDialog("Вернуть в открытые · ещё 5 мин");
    await settle(300);

    expect(callsTo("/undo-close", "POST")).toHaveLength(1);
    expect(text()).not.toContain("Отмечено полученным");
    expect(text()).not.toContain("Получено (1)");
  });

  it("⋯ закрытого после окна: возврата нет, копия и удаление есть", async () => {
    respondClose({ cards: () => [closedGift({ undoUntil: past() })] });
    await mount();
    await openClosedMenu();

    const menu = dialogElement()?.textContent ?? "";
    expect(menu).toContain("Хочу ещё такой");
    expect(menu).toContain("Удалить");
    expect(menu).not.toContain("Вернуть в открытые");
  });

  it("«Хочу ещё такой»: OPEN-копия без expiresOn, тост и перечитывание", async () => {
    const created = gift({ id: "g-copy", title: "Свитер" });
    respondClose({
      cards: () => [closedGift()],
      create: () => ({ ok: true, data: created }),
    });
    await mount();
    const readsBefore = listReadsNow();
    await openClosedMenu();

    await pressInDialog("Хочу ещё такой");
    await settle(300);

    const createCall = callsTo("/me/gifts", "POST")[0] as
      | [string, { body?: unknown } | undefined]
      | undefined;
    expect(createCall?.[1]?.body).toEqual({
      title: "Свитер",
      description: null,
      linkUrl: null,
      priceAmount: 250000,
      priceCurrency: "RUB",
      visibility: "PUBLIC",
      quantity: "SINGLE",
    });
    expect(text()).toContain("Добавлено в вишлист");
    expect(listReadsNow()).toBeGreaterThan(readsBefore);
  });

  it("«Удалить» закрытое: confirm называет желание, DELETE и тост", async () => {
    respondClose({
      cards: () => [closedGift()],
      remove: () => ({ ok: true, data: { id: "g2" } }),
    });
    await mount();
    await openClosedMenu();

    await pressInDialog("Удалить");
    await settle(300);

    expect(dialogElement()?.textContent).toContain("Удалить «Свитер»?");
    expect(dialogElement()?.textContent).toContain(
      "Желание исчезнет из вишлиста. Это нельзя отменить.",
    );

    await pressInDialog("Удалить");
    await settle(300);

    expect(callsTo("/me/gifts/g2", "DELETE")).toHaveLength(1);
    expect(text()).toContain("Желание удалено.");
  });
});
