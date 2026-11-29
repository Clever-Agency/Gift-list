// @vitest-environment happy-dom
import { formatDate, formatPrice, type ReservationCard } from "@gift-list/contracts";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "@/session/auth-context";
import { click, controlByText, dialogElement, settle } from "@/test/dom";
import { addCalendarDays, todayInZone } from "@/ui/reservation-extend-dialog";
import ReservationsScreen from "../../app/(app)/(tabs)/reservations";

const api = vi.hoisted(() => ({ apiRequest: vi.fn() }));
const store = vi.hoisted(() => ({ clearSessionToken: vi.fn() }));
const zone = vi.hoisted(() => ({ deviceTimeZone: vi.fn() }));
const navigation = vi.hoisted(() => ({
  replace: vi.fn(),
  push: vi.fn(),
  navigate: vi.fn(),
  back: vi.fn(),
  canGoBack: vi.fn(() => true),
}));
const search = vi.hoisted(() => ({ params: {} as Record<string, string | undefined> }));

/**
 * `useFocusEffect` stand-in: expo-router runs the callback while the screen is
 * focused and its cleanup when it blurs. `blur()`/`refocus()` walk the screen
 * through that, like a return from the wish detail would.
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
vi.mock("expo-symbols", async () => {
  const React = await import("react");
  return {
    SymbolView: () => React.createElement("span", { "data-testid": "icon" }),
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
vi.mock("expo-router", async () => {
  const React = await import("react");
  return {
    router: navigation,
    Stack: { Screen: () => null },
    // An honest `asChild`: the router's `Link` hands `href` and `onPress` to its
    // only child and draws nothing of its own — `NavLink` draws the anchor.
    Link: function Link({
      href,
      asChild,
      children,
    }: {
      href: string;
      asChild?: boolean;
      children: React.ReactElement<Record<string, unknown>>;
    }) {
      if (!asChild) return React.createElement("a", { href }, children);
      return React.cloneElement(children, { href });
    },
    useLocalSearchParams: () => search.params,
    useFocusEffect: (effect: () => void | (() => void)) => {
      const focused = React.useSyncExternalStore(
        focusStore.subscribe,
        focusStore.snapshot,
        focusStore.snapshot,
      );
      React.useEffect(() => {
        if (!focused) return undefined;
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
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const user = {
  id: "u2",
  email: "anna@b.test",
  name: "Анна",
  nick: "anna",
  timeZone: "Europe/Minsk",
};

const sessionReady = { ok: true, data: user };
const sessionAnonymous = {
  ok: false,
  code: "UNAUTHENTICATED",
  message: "Authentication required",
};

function card(overrides: Partial<ReservationCard> = {}): ReservationCard {
  return {
    giftId: "g1",
    titleSnapshot: "Плед",
    status: "RESERVED",
    ownerNick: "anya",
    dueAt: "2026-12-01",
    phase: "ACTIVE",
    bought: false,
    holderVisibleToOwner: false,
    holderVisibleToOthers: true,
    description: null,
    priceAmount: null,
    priceCurrency: null,
    photoUrl: null,
    canOpenGift: true,
    ...overrides,
  };
}

function listAnswer(cards: ReservationCard[]) {
  return { ok: true, data: { reservations: cards } };
}

/** A deadline day still ahead in the holder's zone: «Продлить до…» is offered. */
function dueSoon(days = 5): string {
  return addCalendarDays(todayInZone("Europe/Minsk"), days);
}

/** The session, the list and the one action answer the screen can ask for. */
function respond(
  reservations: unknown,
  action?: unknown,
  session: unknown = sessionReady,
) {
  api.apiRequest.mockImplementation(function answer(path: string, init?: { method?: string }) {
    if (path === "/api/v1/me") return Promise.resolve(session);
    if (path === "/api/v1/me/reservations") return Promise.resolve(reservations);
    if (path.startsWith("/api/v1/me/reservations/")) {
      return Promise.resolve(action ?? { ok: false, code: "CONFLICT", message: "Conflict" });
    }
    if (path === "/api/v1/gifts/g1/reserve") {
      return Promise.resolve({ ok: true, data: { id: "g1" } });
    }
    void init;
    return Promise.resolve({ ok: false, code: "NOT_FOUND", message: "Not found" });
  });
}

function updateCalls() {
  return api.apiRequest.mock.calls.filter(
    ([path]) => typeof path === "string" && path.startsWith("/api/v1/me/reservations/"),
  ) as [string, { method?: string; body?: string }][];
}

function readCalls() {
  return api.apiRequest.mock.calls.filter(([path]) => path === "/api/v1/me/reservations");
}

let root: Root;
let container: HTMLElement;

function text(): string {
  return document.body.textContent ?? "";
}

function control(label: string): HTMLElement | undefined {
  return controlByText(label, document);
}

/** A control whose accessible name is the label: the ⋮ and the switches have no text. */
function byLabel(label: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[aria-label="${label}"]`);
}

function dialogControl(label: string): HTMLElement | undefined {
  const dialog = dialogElement();
  return dialog ? controlByText(label, dialog) : undefined;
}

/** The card button of a card: the ⋮, the switches and the footer are siblings, not it. */
function cardLink(giftId = "g1"): HTMLElement | null {
  const card = container.querySelector<HTMLElement>(`[data-testid="reservation-${giftId}"]`);
  return card?.querySelector<HTMLElement>(':scope > [role="button"]') ?? null;
}

async function mount() {
  await act(async () => {
    root.render(
      <AuthProvider>
        <ReservationsScreen />
      </AuthProvider>,
    );
  });
  await settle(20);
}

beforeEach(() => {
  vi.resetAllMocks();
  focusStore.reset();
  navigation.canGoBack.mockReturnValue(true);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

/**
 * Story 5.5 (FR-25, A-14): экран «Мои брони» держателя — список, пустое
 * состояние, ошибка/повтор, действия одной карточки, busy и перечитывание на
 * `CONFLICT`/`NOT_FOUND`.
 */
describe("экран «Мои брони»", () => {
  it("показывает заголовок, снимок названия, «для @ник» и чип-дату", async () => {
    respond(listAnswer([card()]));
    await mount();

    expect(text()).toContain("Мои брони");
    expect(text()).toContain("Плед");
    // CLE-129, T4.4 / D-84 п. 15: «для @ника» — ссылка на профиль владельца.
    expect(text()).toContain("для");
    expect(text()).toContain("@anya");
    expect(container.querySelector('[role="link"][href="/u/anya"]')).not.toBeNull();
    expect(text()).toContain("до 01.12.2026");
  });

  /**
   * D-75: a reservation is a foreign wish, so the card carries the heart into the
   * prefilled form. It sits in the card cell next to the card button, not inside it;
   * after losing access (`canOpenGift = false`) the source is unreachable, so the
   * heart is gone with the card link.
   */
  it("сердечко открывает форму с источником, без доступа — сердечка нет", async () => {
    respond(listAnswer([card(), card({ giftId: "g2", titleSnapshot: "Свитер", canOpenGift: false })]));
    await mount();

    const heart = container.querySelector<HTMLAnchorElement>(
      '[data-testid="reservation-g1-heart"]',
    );
    expect(heart, "сердечко брони").not.toBeNull();
    expect(heart?.getAttribute("href")).toBe("/gifts/new?from=gift:g1");
    expect(heart?.getAttribute("aria-label")).toBe("Добавить в мой вишлист");

    const link = cardLink("g1");
    expect(link?.contains(heart as Node)).toBe(false);

    await click(heart);
    expect(navigation.navigate).toHaveBeenCalledWith("/gifts/new?from=gift:g1");
    expect(container.querySelector('[data-testid="reservation-g2-heart"]')).toBeNull();
  });

  /**
   * Story 6.2: «Брони» — корень вкладки. Ручной ссылки «К моему вишлисту» нет, за
   * «назад» отвечает системная кнопка Android (она ведёт на «Вишлист»).
   */
  it("у корня вкладки нет ссылки «К моему вишлисту»", async () => {
    respond(listAnswer([card()]));
    await mount();

    expect(container.querySelector('[data-testid="reservations-back"]')).toBeNull();
    expect(text()).not.toContain("К моему вишлисту");
  });

  it("пустой список — «Броней нет» с подсказкой", async () => {
    respond(listAnswer([]));
    await mount();

    expect(text()).toContain("Броней нет");
    expect(text()).toContain("Нажмите «Куплю сам» у желания друга — бронь появится здесь.");
  });

  it("сеть на списке — текст и «Повторить», повтор перечитывает", async () => {
    respond({ ok: false, network: true });
    await mount();

    expect(text()).toContain("Не получилось загрузить. Проверьте сеть.");
    respond(listAnswer([card()]));
    await click(control("Повторить"));
    await settle(20);

    expect(text()).toContain("Плед");
  });

  it("аноним уходит на вход с возвратом на /reservations", async () => {
    respond(listAnswer([]), undefined, sessionAnonymous);
    await mount();

    expect(navigation.replace).toHaveBeenCalledWith({
      pathname: "/login",
      params: { next: "/reservations" },
    });
  });

  it("«Подарил» шлёт одно действие и заменяет карточку ответом (Story 5.7)", async () => {
    respond(listAnswer([card({ dueAt: dueSoon() })]), {
      ok: true,
      data: card({ phase: "GIVEN" }),
    });
    await mount();

    await click(control("Подарил"));
    await settle(20);

    const calls = updateCalls();
    expect(calls).toHaveLength(1);
    expect(calls[0]![1]).toEqual({
      method: "PATCH",
      body: { action: "given" },
    });
    expect(text()).toContain("Подарено");
    expect(control("Подарил")).toBeUndefined();
  });

  it("после срока «Продлить до…» нет, «Подарил» и «Снять бронь» на месте", async () => {
    respond(listAnswer([card({ dueAt: "2020-01-01" })]));
    await mount();

    expect(control("Продлить до…")).toBeUndefined();
    expect(control("Подарил")).toBeDefined();
    expect(byLabel("Меню: Плед")).toBeDefined();
  });

  it("до срока «Продлить до…» остаётся", async () => {
    respond(listAnswer([card({ dueAt: dueSoon() })]));
    await mount();

    expect(control("Продлить до…")).toBeDefined();
  });

  it("«Купил» шлёт одно действие и заменяет карточку ответом", async () => {
    respond(listAnswer([card()]), { ok: true, data: card({ bought: true }) });
    await mount();

    await click(byLabel("Купил"));
    await settle(20);

    const calls = updateCalls();
    expect(calls).toHaveLength(1);
    expect(calls[0]![1]).toEqual({
      method: "PATCH",
      body: { action: "bought", value: true },
    });
    expect(text()).toContain("Куплено");
  });

  it("двойное нажатие не отправляет два запроса", async () => {
    let answer: (value: unknown) => void = function noop() {};
    api.apiRequest.mockImplementation(function answerWith(path: string) {
      if (path === "/api/v1/me") return Promise.resolve(sessionReady);
      if (path === "/api/v1/me/reservations") return Promise.resolve(listAnswer([card()]));
      return new Promise((resolve) => {
        answer = resolve;
      });
    });
    await mount();

    await click(byLabel("Купил"));
    await click(byLabel("Купил"));
    expect(updateCalls()).toHaveLength(1);

    await act(async () => {
      answer({ ok: true, data: card({ bought: true }) });
    });
    await settle(20);
    expect(text()).toContain("Куплено");
  });

  it("сеть на действии: тост и карточка не меняется", async () => {
    respond(listAnswer([card()]), { ok: false, network: true });
    await mount();

    await click(byLabel("Купил"));
    await settle(20);

    expect(text()).toContain("Нет соединения. Попробуйте ещё раз.");
    expect(text()).not.toContain("Куплено");
  });

  it("CONFLICT: тост и перечитывание списка", async () => {
    respond(listAnswer([card()]), { ok: false, code: "CONFLICT", message: "Conflict" });
    await mount();
    const before = readCalls().length;

    await click(byLabel("Купил"));
    await settle(20);

    expect(text()).toContain("Конфликт данных. Обновите страницу и повторите.");
    expect(readCalls().length).toBe(before + 1);
  });

  it("переключатель видимости для гостей уходит без флага владельца", async () => {
    respond(listAnswer([card()]), {
      ok: true,
      data: card({ holderVisibleToOthers: false }),
    });
    await mount();

    expect(text()).not.toContain("Показать владельцу, что это я");

    await click(byLabel("Показывать другим гостям, что дарю я"));
    await settle(20);

    const calls = updateCalls();
    expect(calls).toHaveLength(1);
    expect(calls[0]![1]).toEqual({
      method: "PATCH",
      body: {
        action: "visibility",
        holderVisibleToOthers: false,
      },
    });
  });

  it("продление: дата вне диапазона остаётся в диалоге с текстом сервера", async () => {
    const due = dueSoon();
    respond(listAnswer([card({ dueAt: due })]), {
      ok: false,
      code: "VALIDATION",
      message: "Due date out of range",
      reason: "DUE_OUT_OF_RANGE",
      params: { max: "20.12.2026" },
    });
    await mount();

    await click(control("Продлить до…"));
    await settle(20);
    await click(dialogControl("Подтвердить"));
    await settle(20);

    expect(text()).toContain("Выберите дату не позже 20.12.2026.");
    expect(dialogElement()).not.toBeNull();
    expect(text()).toContain(`до ${formatDate(due, "ru", { year: false })}`);
  });

  /**
   * CLE-124/S9b-3 (D-12): if the deadline passed between the read and the press,
   * the server answers `RESERVATION_DUE_PASSED`; the form sentence names it and the
   * list is reread, so the extension is gone.
   */
  it("RESERVATION_DUE_PASSED: «Срок брони прошёл…» и продления больше нет", async () => {
    respond(listAnswer([card({ dueAt: dueSoon() })]), {
      ok: false,
      code: "CONFLICT",
      message: "The reservation deadline has passed",
      reason: "RESERVATION_DUE_PASSED",
    });
    await mount();

    await click(control("Продлить до…"));
    await settle(20);
    await click(dialogControl("Подтвердить"));
    await settle(20);

    expect(text()).toContain("Срок брони прошёл — продлить уже нельзя.");
    expect(dialogElement()).toBeNull();

    respond(listAnswer([card({ dueAt: "2020-01-01" })]));
    await act(async () => focusStore.set(false));
    await act(async () => focusStore.set(true));
    await settle(20);
    expect(control("Продлить до…")).toBeUndefined();
  });

  it("продление: успешный ответ заменяет карточку и порядок по сроку", async () => {    const due = dueSoon(10);
    respond(
      listAnswer([
        card({ dueAt: dueSoon(20) }),
        card({ giftId: "g2", titleSnapshot: "Свитер", dueAt: due }),
      ]),
      { ok: true, data: card({ giftId: "g2", titleSnapshot: "Свитер", dueAt: dueSoon(2) }) },
    );
    await mount();

    // Вторая карточка — «Свитер»: её «Продлить до…» — вторая по счёту.
    const extendButtons = Array.from(
      container.querySelectorAll<HTMLElement>('[data-testid$="-extend"]'),
    );
    expect(extendButtons).toHaveLength(2);
    await click(extendButtons[1]);
    await settle(20);
    await click(dialogControl("Подтвердить"));
    await settle(20);

    const body = text();
    expect(body.indexOf("Свитер")).toBeLessThan(body.indexOf("Плед"));
  });

  it("«Снять бронь» из ⋮: confirm, DELETE, карточка исчезает", async () => {
    respond(listAnswer([card()]));
    await mount();

    await click(byLabel("Меню: Плед"));
    await settle(20);
    await click(dialogControl("Снять бронь"));
    await settle(300);

    expect(text()).toContain("Снять бронь? Желание снова станет открытым.");
    await click(dialogControl("Снять бронь"));
    await settle(20);

    const release = api.apiRequest.mock.calls.filter(
      ([path, init]) =>
        path === "/api/v1/gifts/g1/reserve" &&
        typeof init === "object" &&
        init !== null &&
        (init as { method?: string }).method === "DELETE",
    );
    expect(release).toHaveLength(1);
    expect(text()).toContain("Броней нет");
  });

  it("ссылка на деталь только при canOpenGift", async () => {
    respond(listAnswer([card({ canOpenGift: false })]));
    await mount();

    expect(cardLink()).toBeNull();
    expect(byLabel("Купил")).toBeDefined();

    await act(async () => root.unmount());
    root = createRoot(container);
    respond(listAnswer([card({ canOpenGift: true })]));
    await mount();

    await click(cardLink());
    expect(navigation.push).toHaveBeenCalledWith({
      pathname: "/gifts/[id]",
      // D-78: «Назад» со страницы желания возвращает в «Мои брони».
      params: { id: "g1", from: "reservations" },
    });
  });

  /** D-64.7: цена — текущая цена желания; у недоступного желания её нет. */
  it("цена есть у доступного желания и пропадает при canOpenGift = false", async () => {
    respond(listAnswer([card({ priceAmount: 250000, priceCurrency: "RUB" })]));
    await mount();

    expect(text()).toContain(formatPrice(250000, "RUB", "ru"));

    await act(async () => root.unmount());
    root = createRoot(container);
    respond(
      listAnswer([card({ canOpenGift: false, priceAmount: 250000, priceCurrency: "RUB" })]),
    );
    await mount();

    expect(text()).not.toContain(formatPrice(250000, "RUB", "ru"));
    expect(cardLink()).toBeNull();
    expect(byLabel("Купил")).toBeDefined();
  });

  it("в GIVEN нет продления и «Подарил», но «Купил» и ⋮ на месте", async () => {
    respond(listAnswer([card({ phase: "GIVEN" })]));
    await mount();

    expect(text()).toContain("Подарено");
    expect(control("Продлить до…")).toBeUndefined();
    expect(control("Подарил")).toBeUndefined();
    expect(byLabel("Купил")).toBeDefined();
    expect(byLabel("Меню: Плед")).toBeDefined();
  });

  it("возврат на экран тихо перечитывает список", async () => {
    respond(listAnswer([card()]));
    await mount();
    const before = readCalls().length;

    await act(async () => focusStore.set(false));
    await act(async () => focusStore.set(true));
    await settle(20);

    expect(readCalls().length).toBe(before + 1);
  });

  /**
   * R1 (CLE-119): снятие и действия одной карточки идут одной очередью. Пока
   * запрос карточки в полёте, её ⋮ и «Продлить до…» не открываются, а «Купил» не
   * шлёт второй запрос; иначе два запроса гоняются за одну бронь.
   */
  describe("одна карточка — одно действие за раз", () => {
    /** The session and the list answer; every other request stays in flight. */
    function respondPending() {
      let answer: (value: unknown) => void = function noop() {};
      api.apiRequest.mockImplementation(function answerWith(path: string) {
        if (path === "/api/v1/me") return Promise.resolve(sessionReady);
        if (path === "/api/v1/me/reservations") {
          return Promise.resolve(listAnswer([card({ dueAt: dueSoon() })]));
        }
        return new Promise((resolve) => {
          answer = resolve;
        });
      });
      return function resolvePending(value: unknown) {
        answer(value);
      };
    }

    it("пока летит действие, ⋮ и продление не открываются", async () => {
      const resolvePending = respondPending();
      await mount();

      await click(byLabel("Купил"));
      await settle(10);
      expect(updateCalls()).toHaveLength(1);

      await click(control("Продлить до…"));
      await click(byLabel("Меню: Плед"));
      await settle(10);
      expect(dialogElement()).toBeNull();
      expect(updateCalls()).toHaveLength(1);

      await act(async () => {
        resolvePending({ ok: true, data: card({ bought: true }) });
      });
      await settle(20);
      expect(text()).toContain("Куплено");
    });

    it("пока летит снятие, «Купил» не отправляет запрос", async () => {
      const resolvePending = respondPending();
      await mount();

      await click(byLabel("Меню: Плед"));
      await settle(20);
      await click(dialogControl("Снять бронь"));
      await settle(300);
      await click(dialogControl("Снять бронь"));
      await settle(10);
      expect(
        api.apiRequest.mock.calls.filter(
          ([path, init]) =>
            path === "/api/v1/gifts/g1/reserve" &&
            typeof init === "object" &&
            init !== null &&
            (init as { method?: string }).method === "DELETE",
        ),
      ).toHaveLength(1);

      await click(byLabel("Купил"));
      await settle(10);
      expect(updateCalls()).toHaveLength(0);

      await act(async () => {
        resolvePending({ ok: true, data: { id: "g1" } });
      });
      await settle(20);
      expect(text()).toContain("Броней нет");
    });
  });
});

/**
 * Story 6.4 (`DESIGN.md` → «Куда уходит фокус»): the card's ⋮ and «Продлить до…»
 * take focus back when their layers close, and the ⋮ reports the open menu.
 */
describe("фокус после закрытия слоёв", () => {
  it("⋮ сообщает aria-expanded, пока меню открыто", async () => {
    respond(listAnswer([card()]));
    await mount();

    const menu = byLabel("Меню: Плед");
    expect(menu?.getAttribute("aria-expanded")).toBe("false");
    await click(menu);
    await settle(20);

    expect(byLabel("Меню: Плед")?.getAttribute("aria-expanded")).toBe("true");
  });

  it("продление: «Отмена» возвращает фокус на «Продлить до…»", async () => {
    respond(listAnswer([card({ dueAt: dueSoon() })]));
    await mount();

    const cta = container.querySelector<HTMLElement>('[data-testid="reservation-g1-extend"]');
    expect(cta).not.toBeNull();
    cta?.focus();
    expect(document.activeElement).toBe(cta);

    await click(cta);
    await settle(20);
    expect(dialogElement()).not.toBeNull();

    await click(dialogControl("Отмена"));
    await settle(300);

    expect(dialogElement()).toBeNull();
    expect(document.activeElement).toBe(cta);
  });

  it("снятие брони: «Отмена» возвращает фокус на ⋮ карточки", async () => {
    respond(listAnswer([card()]));
    await mount();

    const menu = byLabel("Меню: Плед");
    expect(menu).not.toBeNull();
    await click(menu);
    await settle(20);

    await click(dialogControl("Снять бронь"));
    await settle(300);
    expect(dialogElement()?.textContent).toContain("Снять бронь? Желание снова станет открытым.");

    await click(dialogControl("Отмена"));
    await settle(300);

    expect(dialogElement()).toBeNull();
    expect(document.activeElement).toBe(menu);
  });
});
