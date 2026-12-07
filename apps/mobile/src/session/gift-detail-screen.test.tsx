// @vitest-environment happy-dom
import {
  formatDate,
  type GiftCard,
  type ReservationCard as ReservationCardData,
} from "@gift-list/contracts";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "@/session/auth-context";
import { click, dialogElement, settle, typeInto } from "@/test/dom";
import { addCalendarDays, todayInZone } from "@/ui/reservation-extend-dialog";
import GiftDetailScreen from "../../app/(app)/gifts/[id]/index";

const api = vi.hoisted(() => ({ apiRequest: vi.fn() }));
const navigation = vi.hoisted(() => ({
  replace: vi.fn(),
  push: vi.fn(),
  navigate: vi.fn(),
  back: vi.fn(),
  canGoBack: vi.fn(),
}));
const search = vi.hoisted(() => ({ params: { id: "g1" } as Record<string, string | undefined> }));

vi.mock("@/api/client", () => api);
vi.mock("@/session/device-time-zone", () => ({ deviceTimeZone: () => "Europe/Minsk" }));
vi.mock("@/platform/session-token", () => ({ clearSessionToken: vi.fn() }));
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
    // The real `Link asChild` hands its `href` and `onPress` to the child; the stub
    // keeps the target visible as `data-href` and forwards a click to the handler,
    // so a test can assert both where a link leads and what a press does.
    Link: ({
      href,
      onPress,
      children,
    }: {
      href?: string;
      onPress?: (event?: unknown) => void;
      children?: React.ReactNode;
    }) =>
      React.createElement(
        "span",
        { "data-href": String(href), onClick: onPress },
        children,
      ),
    Stack: { Screen: () => null },
    useLocalSearchParams: () => search.params,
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

/**
 * The deadline day of the fixtures: still ahead in the holder's zone, so «Продлить
 * до…» is offered. A fixed day would turn the card into a passed deadline on that
 * calendar day and hide the very button these tests press.
 */
const DUE_ON = addCalendarDays(todayInZone("Europe/Minsk"), 5);
const DUE_TEXT = formatDate(DUE_ON, "ru");

function gift(overrides: Partial<GiftCard> = {}): GiftCard {
  return {
    id: "g1",
    title: "Наушники",
    description: null,
    priceAmount: null,
    priceCurrency: null,
    linkUrl: null,
    visibility: "PUBLIC",
    quantity: "SINGLE",
    expiresOn: null,
    archivedAt: null,
    tags: [],
    status: "RESERVED",
    reservedBy: { id: "u2", nick: "anna", displayName: "Анна" },
    reservationLabel: null,
    ownerAction: null,
    reservation: {
      dueAt: DUE_ON,
      phase: "ACTIVE",
      bought: false,
      holderVisibleToOwner: false,
      holderVisibleToOthers: true,
    },
    ...overrides,
  };
}

let root: Root;
let container: HTMLElement;

function text(): string {
  return document.body.textContent ?? "";
}

function control(label: string): HTMLElement | undefined {
  return Array.from(document.querySelectorAll<HTMLElement>('button, [role="button"]')).find(
    (node) => (node.textContent ?? "").includes(label),
  );
}

function dialogControl(label: string): HTMLElement | undefined {
  return Array.from(
    dialogElement()?.querySelectorAll<HTMLElement>('button, [role="button"]') ?? [],
  ).find((node) => (node.textContent ?? "").includes(label));
}

function releaseCalls(): unknown[][] {
  return api.apiRequest.mock.calls.filter(
    ([path, init]) =>
      path === "/api/v1/gifts/g1/reserve" &&
      typeof init === "object" &&
      init !== null &&
      (init as { method?: string }).method === "DELETE",
  );
}

function giftReads(): number {
  return api.apiRequest.mock.calls.filter(([path]) => path === "/api/v1/gifts/g1").length;
}

/** The holder's one-action route of Story 5.5. */
function actionCalls(): unknown[][] {
  return api.apiRequest.mock.calls.filter(
    ([path, init]) =>
      path === "/api/v1/me/reservations/g1" &&
      typeof init === "object" &&
      init !== null &&
      (init as { method?: string }).method === "PATCH",
  );
}

function switchNamed(label: string): HTMLElement | undefined {
  return Array.from(document.querySelectorAll<HTMLElement>('[role="switch"]')).find(
    (node) => node.getAttribute("aria-label") === label,
  );
}

async function mount(extra?: ReactNode) {
  await act(async () => {
    root.render(
      <AuthProvider>
        <GiftDetailScreen />
        {extra}
      </AuthProvider>,
    );
  });
  await settle();
}

/** The answer of `PATCH /api/v1/me/reservations/:giftId` — the updated reservation card. */
function reservationCard(overrides: Partial<ReservationCardData> = {}): ReservationCardData {
  return {
    giftId: "g1",
    titleSnapshot: "Наушники",
    status: "RESERVED",
    ownerNick: "anya",
    dueAt: DUE_ON,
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

/**
 * The first read answers `card`, the release answers `release`, and the holder's
 * action answers `action` (a reservation card by default).
 */
function respond(
  card: GiftCard,
  release: unknown = { ok: true, data: { id: "g1" } },
  action: unknown = { ok: true, data: reservationCard() },
) {
  api.apiRequest.mockImplementation(function answer(path: string, init?: { method?: string }) {
    if (path === "/api/v1/me") return Promise.resolve({ ok: true, data: user });
    // D-63: the owner route comes first; a foreign wish is NOT_FOUND there, so
    // the page then asks the viewer route exactly as before.
    if (path === "/api/v1/me/gifts/g1") {
      return Promise.resolve({ ok: false, code: "NOT_FOUND", message: "Not found" });
    }
    if (path === "/api/v1/gifts/g1" && (init?.method ?? "GET") === "GET") {
      return Promise.resolve({ ok: true, data: card });
    }
    if (path === "/api/v1/gifts/g1/reserve" && init?.method === "DELETE") {
      return Promise.resolve(release);
    }
    if (path === "/api/v1/me/reservations/g1" && init?.method === "PATCH") {
      return Promise.resolve(action);
    }
    return Promise.resolve({ ok: false, code: "NOT_FOUND", message: "Not found" });
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  search.params = { id: "g1" };
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

/**
 * Story 5.2 (UI_HOLDER): у держателя есть блок `reservation`, поэтому на детали
 * вместо подсказки «Уже забронирован» стоит `secondary` «Снять бронь» → confirm
 * «Снять бронь? Желание снова станет открытым.» → карточка сама становится `OPEN`.
 */
describe("деталь желания: снятие своей брони", () => {
  it("держатель видит «Снять бронь» вместо подсказки, гость — подсказку", async () => {
    respond(gift());
    await mount();

    expect(control("Снять бронь")).toBeDefined();
    expect(text()).not.toContain("Уже забронирован");
    // D-77: the page never spells the status out — the lock on the photo does.
    expect(document.querySelector('[data-testid="gift-photo-reserved"]')).not.toBeNull();
    expect(text()).not.toContain("Забронирован");

    await act(async () => root.unmount());
    root = createRoot(container);
    respond(gift({ reservation: undefined, reservedBy: null }));
    await mount();

    expect(control("Снять бронь")).toBeUndefined();
    expect(text()).toContain("Уже забронирован");
  });

  it("подтверждение снимает бронь одним DELETE и карточка сразу открыта", async () => {
    respond(gift());
    await mount();

    await click(control("Снять бронь"));
    await settle();
    expect(dialogElement()?.textContent).toContain(
      "Снять бронь? Желание снова станет открытым.",
    );

    await click(dialogControl("Снять бронь"));
    await settle();

    expect(releaseCalls()).toHaveLength(1);
    expect(releaseCalls()[0]![1]).toEqual({ method: "DELETE" });
    expect(dialogElement()).toBeNull();
    expect(text()).not.toContain("Открыт");
    expect(text()).toContain("Куплю сам");
    expect(text()).not.toContain("Забронирован");
  });

  it("«Отмена» ничего не отправляет и оставляет бронь", async () => {
    respond(gift());
    await mount();

    await click(control("Снять бронь"));
    await settle();
    await click(dialogControl("Отмена"));
    await settle();

    expect(releaseCalls()).toHaveLength(0);
    expect(document.querySelector('[data-testid="gift-photo-reserved"]')).not.toBeNull();
  });

  it("сеть на подтверждении: общая фраза формы, карточка не меняется", async () => {
    respond(gift(), { ok: false, network: true });
    await mount();

    await click(control("Снять бронь"));
    await settle();
    await click(dialogControl("Снять бронь"));
    await settle();

    expect(text()).toContain("Нет соединения. Попробуйте ещё раз.");
    expect(dialogElement()).toBeNull();
    expect(document.querySelector('[data-testid="gift-photo-reserved"]')).not.toBeNull();
    expect(giftReads()).toBe(1);
  });

  it("CONFLICT: тост и перечитывание желания", async () => {
    respond(gift(), { ok: false, code: "CONFLICT", message: "Reservation changed" });
    await mount();

    await click(control("Снять бронь"));
    await settle();
    await click(dialogControl("Снять бронь"));
    await settle();

    expect(text()).toContain("Конфликт данных. Обновите страницу и повторите.");
    expect(giftReads()).toBe(2);
  });

  it("подтверждение показано в слое с обеими кнопками и доступным именем", async () => {
    respond(gift());
    await mount();

    await click(control("Снять бронь"));
    await settle();

    const dialog = dialogElement();
    expect(dialog?.getAttribute("role")).toBe("dialog");
    expect(dialog?.textContent).toContain("Отмена");
    expect(dialog?.textContent).toContain("Снять бронь");
    const name = document.getElementById(dialog?.getAttribute("aria-labelledby") ?? "");
    expect(name?.textContent).toBe("Снять бронь? Желание снова станет открытым.");
  });
});

/**
 * Story 5.5 (`EXPERIENCE.md` → «Подписи брони», `DESIGN.md` → ReservationCard):
 * у держателя в детали те же действия, что в «Моих бронях», — подпись фазы,
 * «Продлить до…», «Купил» и переключатель «Показывать другим гостям, что дарю я».
 * Снятие — из 5.2, одно.
 */
describe("деталь желания: действия держателя", () => {
  it("держатель видит фазу, продление, «Купил» и переключатели", async () => {
    respond(gift());
    await mount();

    // ACTIVE уже содержит полную дату детали, отдельной строки нет.
    expect(text()).toContain(`Вы берёте · до ${DUE_TEXT}`);
    expect(control("Продлить до…")).toBeDefined();
    expect(control("Подарил")).toBeDefined();
    // D-80: отметка — кнопка, а не переключатель со снятием.
    expect(control("Купил")).toBeDefined();
    expect(switchNamed("Купил")).toBeUndefined();
    expect(switchNamed("Показывать другим гостям, что дарю я")).toBeDefined();
    // The holder has their own reservation block and gets no «Берёт …» line.
    expect(text()).not.toContain("Берёт");
    // Снятие из 5.2 не продублировано рядом с новыми действиями.
    const releases = Array.from(
      document.querySelectorAll<HTMLElement>('button, [role="button"]'),
    ).filter((node) => (node.textContent ?? "").includes("Снять бронь"));
    expect(releases).toHaveLength(1);
  });

  it("гость не видит действий держателя", async () => {
    respond(
      gift({
        reservedBy: { id: "u3", nick: "petya", displayName: "Петя" },
        reservation: undefined,
      }),
    );
    await mount();

    expect(text()).toContain("Уже забронирован");
    // CLE-129, T4.2 / D-55: the guest sees «Берёт Петя», and the name is a link
    // to the holder's profile `/u/petya`.
    expect(text()).toContain("Берёт");
    const holderLink = Array.from(
      document.querySelectorAll<HTMLElement>('[role="link"]'),
    ).find(function namedPeter(node) {
      return node.textContent === "Петя";
    });
    expect(holderLink).toBeDefined();
    expect(holderLink?.closest('[data-href="/u/petya"]')).not.toBeNull();
    expect(control("Продлить до…")).toBeUndefined();
    expect(control("Подарил")).toBeUndefined();
    expect(control("Купил")).toBeUndefined();
    expect(switchNamed("Показывать другим гостям, что дарю я")).toBeUndefined();
    expect(switchNamed("Купил")).toBeUndefined();
  });

  /** Story 5.7: «Подарил» спрашивает и одним действием переводит бронь в `GIVEN`. */
  it("«Подарил» шлёт одно действие и показывает этап «Подарено»", async () => {
    respond(gift(), undefined, { ok: true, data: reservationCard({ phase: "GIVEN" }) });
    await mount();

    await click(control("Подарил"));
    await settle();
    expect(dialogElement()?.textContent).toContain("Подарил «Наушники»?");
    expect(dialogElement()?.textContent).toContain("Отменить это действие будет нельзя.");
    expect(actionCalls()).toHaveLength(0);

    await click(dialogControl("Подарил"));
    await settle();

    const calls = actionCalls();
    expect(calls).toHaveLength(1);
    expect(calls[0]![1]).toEqual({
      method: "PATCH",
      body: { action: "given" },
    });
    expect(text()).toContain("Подарено");
    expect(control("Подарил")).toBeUndefined();
    expect(control("Продлить до…")).toBeUndefined();
    expect(control("Купил")).toBeDefined();
  });

  /**
   * Story 5.7 / «Подписи брони»: the guest who is not the holder reads the stage
   * «Подарено» (or «Куплено»), even when the holder hid their name. The holder's
   * own phase stays in the reservation block above.
   */
  it("гость видит этап «Подарено» без имени, даже когда даритель его скрыл", async () => {
    respond(gift({ reservation: undefined, reservedBy: null, reservationLabel: "GIVEN" }));
    await mount();

    expect(text()).toContain("Подарено");
    expect(text()).not.toContain("Берёт");
    expect(control("Подарил")).toBeUndefined();
  });

  it("«Купил» шлёт одно действие после подтверждения и берёт карточку из ответа", async () => {
    respond(gift(), undefined, { ok: true, data: reservationCard({ bought: true }) });
    await mount();

    await click(control("Купил"));
    await settle();
    expect(dialogElement()?.textContent).toContain("Купил «Наушники»?");
    expect(actionCalls()).toHaveLength(0);

    await click(dialogControl("Купил"));
    await settle();

    const calls = actionCalls();
    expect(calls).toHaveLength(1);
    expect(calls[0]![1]).toEqual({
      method: "PATCH",
      body: { action: "bought", value: true },
    });
    // D-80: отметка ставится один раз — кнопки и переключателя снятия больше нет.
    expect(control("Купил")).toBeUndefined();
    expect(switchNamed("Купил")).toBeUndefined();
    expect(text()).toContain("Куплено");
  });

  it("«Отмена» в подтверждении «Купил» ничего не отправляет", async () => {
    respond(gift());
    await mount();

    await click(control("Купил"));
    await settle();
    await click(dialogControl("Отмена"));
    await settle(300);

    expect(dialogElement()).toBeNull();
    expect(actionCalls()).toHaveLength(0);
    expect(control("Купил")).toBeDefined();
    expect(text()).not.toContain("Куплено");
  });

  it("двойное нажатие «Купил» не отправляет два запроса", async () => {
    let answer: (value: unknown) => void = function noop() {};
    api.apiRequest.mockImplementation(function answerWith(path: string, init?: { method?: string }) {
      if (path === "/api/v1/me") return Promise.resolve({ ok: true, data: user });
      if (path === "/api/v1/me/gifts/g1") {
        return Promise.resolve({ ok: false, code: "NOT_FOUND", message: "Not found" });
      }
      if (path === "/api/v1/gifts/g1" && (init?.method ?? "GET") === "GET") {
        return Promise.resolve({ ok: true, data: gift() });
      }
      return new Promise((resolve) => {
        answer = resolve;
      });
    });
    await mount();

    await click(control("Купил"));
    await settle();
    const confirm = dialogControl("Купил");
    await click(confirm);
    await click(confirm);
    expect(actionCalls()).toHaveLength(1);

    await act(async () => {
      answer({ ok: true, data: reservationCard({ bought: true }) });
    });
    await settle();
    expect(text()).toContain("Куплено");
  });

  it("сеть на действии: общий тост, карточка не меняется", async () => {
    respond(gift(), undefined, { ok: false, network: true });
    await mount();

    await click(control("Купил"));
    await settle();
    await click(dialogControl("Купил"));
    await settle();

    expect(text()).toContain("Нет соединения. Попробуйте ещё раз.");
    expect(control("Купил")).toBeDefined();
    expect(text()).not.toContain("Куплено");
  });

  it("CONFLICT на действии: тост и перечитывание желания", async () => {
    respond(gift(), undefined, {
      ok: false,
      code: "CONFLICT",
      message: "Reservation changed",
    });
    await mount();

    await click(control("Купил"));
    await settle();
    await click(dialogControl("Купил"));
    await settle();

    expect(text()).toContain("Конфликт данных. Обновите страницу и повторите.");
    expect(giftReads()).toBe(2);
  });

  it("продление отправляет выбранный день и показывает дату из ответа", async () => {
    respond(gift(), undefined, {
      ok: true,
      data: reservationCard({ dueAt: "2027-01-05", phase: "ACTIVE" }),
    });
    await mount();

    await click(control("Продлить до…"));
    await settle();
    expect(dialogElement()?.textContent).toContain("Продлить до…");

    const minDue = todayInZone("Europe/Minsk");
    const input = dialogElement()?.querySelector<HTMLInputElement>('input[type="date"]');
    expect(input).not.toBeNull();
    await typeInto(input!, minDue);
    await click(dialogControl("Подтвердить"));
    await settle();

    const calls = actionCalls();
    expect(calls).toHaveLength(1);
    expect(calls[0]![1]).toEqual({
      method: "PATCH",
      body: { action: "extend", dueOn: minDue },
    });
    expect(dialogElement()).toBeNull();
    expect(text()).toContain("Вы берёте · до 05.01.2027");
  });

  it("продление: день вне диапазона остаётся в диалоге с текстом сервера", async () => {
    respond(gift(), undefined, {
      ok: false,
      code: "VALIDATION",
      message: "Due date out of range",
      reason: "DUE_OUT_OF_RANGE",
      params: { max: "20.12.2026" },
    });
    await mount();

    await click(control("Продлить до…"));
    await settle();
    await click(dialogControl("Подтвердить"));
    await settle();

    expect(text()).toContain("Выберите дату не позже 20.12.2026.");
    expect(dialogElement()).not.toBeNull();
    expect(text()).toContain(`Вы берёте · до ${DUE_TEXT}`);
  });

  it("переключатель видимости для гостей уходит без флага владельца", async () => {
    respond(gift(), undefined, {
      ok: true,
      data: reservationCard({ holderVisibleToOthers: false }),
    });
    await mount();

    expect(text()).not.toContain("Показать владельцу, что это я");

    await click(switchNamed("Показывать другим гостям, что дарю я"));
    await settle();

    const calls = actionCalls();
    expect(calls).toHaveLength(1);
    expect(calls[0]![1]).toEqual({
      method: "PATCH",
      body: {
        action: "visibility",
        holderVisibleToOthers: false,
      },
    });
    expect(switchNamed("Показывать другим гостям, что дарю я")?.getAttribute("aria-checked")).toBe(
      "false",
    );
  });

  it("в GIVEN подпись «Подарено», продления и «Подарил» нет, остальное на месте", async () => {
    respond(
      gift({
        reservation: {
          dueAt: DUE_ON,
          phase: "GIVEN",
          bought: false,
          holderVisibleToOwner: false,
          holderVisibleToOthers: true,
        },
      }),
    );
    await mount();

    expect(text()).toContain(`до ${DUE_TEXT}`);
    expect(text()).toContain("Подарено");
    expect(control("Продлить до…")).toBeUndefined();
    expect(control("Подарил")).toBeUndefined();
    expect(control("Купил")).toBeDefined();
    expect(switchNamed("Купил")).toBeUndefined();
    expect(switchNamed("Показывать другим гостям, что дарю я")).toBeDefined();
    expect(control("Снять бронь")).toBeDefined();
  });

  /**
   * CLE-124/S9b-3 (§10.6, D-12): `AWAITING_*` — это «Срок истёк», владельца больше
   * ни о чём не спрашивают, а продление после Срока не предлагается.
   */
  it("фазы AWAITING_* подписаны «Срок истёк», продления нет, «Подарил» остаётся", async () => {
    respond(
      gift({
        reservation: {
          dueAt: DUE_ON,
          phase: "AWAITING_OWNER",
          bought: true,
          holderVisibleToOwner: false,
          holderVisibleToOthers: true,
        },
      }),
    );
    await mount();

    expect(text()).toContain("Срок истёк");
    expect(text()).not.toContain("ждём ответа владельца");
    expect(control("Продлить до…")).toBeUndefined();
    expect(control("Подарил")).toBeDefined();
    expect(text()).toContain("Куплено");
  });

  /** D-12: сервер отказал в продлении — фраза из каталога и перечитанное желание. */
  it("RESERVATION_DUE_PASSED: текст «Срок брони прошёл» и продления больше нет", async () => {
    let reads = 0;
    api.apiRequest.mockImplementation(function answer(path: string, init?: { method?: string }) {
      if (path === "/api/v1/me") return Promise.resolve({ ok: true, data: user });
      if (path === "/api/v1/me/gifts/g1") {
        return Promise.resolve({ ok: false, code: "NOT_FOUND", message: "Not found" });
      }
      if (path === "/api/v1/gifts/g1" && (init?.method ?? "GET") === "GET") {
        reads += 1;
        if (reads === 1) return Promise.resolve({ ok: true, data: gift() });
        // The server has already moved the reservation past its deadline.
        return Promise.resolve({
          ok: true,
          data: gift({
            reservation: {
              dueAt: DUE_ON,
              phase: "AWAITING_OWNER",
              bought: false,
              holderVisibleToOwner: false,
              holderVisibleToOthers: true,
            },
          }),
        });
      }
      return Promise.resolve({
        ok: false,
        code: "CONFLICT",
        message: "The reservation deadline has passed",
        reason: "RESERVATION_DUE_PASSED",
      });
    });
    await mount();

    await click(control("Продлить до…"));
    await settle();
    await click(dialogControl("Подтвердить"));
    await settle();

    expect(text()).toContain("Срок брони прошёл — продлить уже нельзя.");
    expect(dialogElement()).toBeNull();
    expect(giftReads()).toBe(2);
    expect(control("Продлить до…")).toBeUndefined();
  });
});

/**
 * R1 (CLE-119): снятие брони (5.2) и действия держателя (5.5) — одна очередь
 * запросов. Пока летит любое из них, остальные кнопки неактивны и второй запрос
 * не уходит: иначе два PATCH/DELETE гоняются за одну и ту же бронь.
 */
describe("деталь желания: одно действие за раз", () => {
  /** The session and the wish answer at once, every other request stays in flight. */
  function respondPending() {
    let answer: (value: unknown) => void = function noop() {};
    api.apiRequest.mockImplementation(function answerWith(path: string, init?: { method?: string }) {
      if (path === "/api/v1/me") return Promise.resolve({ ok: true, data: user });
      if (path === "/api/v1/me/gifts/g1") {
        return Promise.resolve({ ok: false, code: "NOT_FOUND", message: "Not found" });
      }
      if (path === "/api/v1/gifts/g1" && (init?.method ?? "GET") === "GET") {
        return Promise.resolve({ ok: true, data: gift() });
      }
      return new Promise((resolve) => {
        answer = resolve;
      });
    });
    return function resolvePending(value: unknown) {
      answer(value);
    };
  }

  it("пока летит действие держателя, «Снять бронь» неактивна и не открывает confirm", async () => {
    const resolvePending = respondPending();
    await mount();

    await click(control("Купил"));
    await settle();
    await click(dialogControl("Купил"));
    await settle(10);
    expect(actionCalls()).toHaveLength(1);
    expect(control("Снять бронь")?.getAttribute("aria-disabled")).toBe("true");

    await click(control("Снять бронь"));
    await settle(10);
    // Подтверждение «Купил» ещё открыто и занято, а снятие не открыло второе окно.
    expect(dialogElement()?.textContent).toContain("Купил «Наушники»?");
    expect(releaseCalls()).toHaveLength(0);

    await act(async () => {
      resolvePending({ ok: true, data: reservationCard({ bought: true }) });
    });
    await settle();
    expect(dialogElement()).toBeNull();
    expect(control("Снять бронь")?.getAttribute("aria-disabled")).not.toBe("true");
  });

  it("пока летит снятие, «Купил» и продление не отправляют запрос", async () => {
    const resolvePending = respondPending();
    await mount();

    await click(control("Снять бронь"));
    await settle();
    await click(dialogControl("Снять бронь"));
    await settle(10);
    expect(releaseCalls()).toHaveLength(1);

    // D-80: «Купил» — кнопка, и она занята вместе с остальными действиями держателя.
    const bought = control("Купил");
    expect(bought?.getAttribute("aria-disabled")).toBe("true");
    await click(bought);
    await click(control("Продлить до…"));
    await settle(10);
    expect(actionCalls()).toHaveLength(0);
    // Продление не открылось: на экране всё ещё confirm снятия.
    expect(dialogElement()?.textContent).toContain("Снять бронь?");

    await act(async () => {
      resolvePending({ ok: true, data: { id: "g1" } });
    });
    await settle();
    expect(control("Снять бронь")).toBeUndefined();
  });
});

/**
 * AD-15 (14) / D-63: the owner opens `/gifts/{id}` and reads the page from
 * `GET /api/v1/me/gifts/:id` only. There is no redirect to the form any more, the
 * guest route is never asked, and not one word about a reservation appears —
 * even if a broken payload carries a holder. «Изменить» asks the neutral question
 * (T4.4a) and then leads to the edit screen.
 */
describe("деталь желания: сердечко чужого желания (D-75)", () => {
  it("у гостя сердечко ведёт в форму с источником", async () => {
    respond(gift());
    await mount();

    const heart = container.querySelector<HTMLAnchorElement>(
      '[data-testid="gift-heart"]',
    );
    expect(heart, "сердечко чужого желания").not.toBeNull();
    expect(heart?.getAttribute("href")).toBe("/gifts/new?from=gift:g1");
    expect(heart?.getAttribute("aria-label")).toBe("Добавить в мой вишлист");

    await act(async () => {
      heart?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle();
    expect(navigation.navigate).toHaveBeenCalledWith("/gifts/new?from=gift:g1");
  });

  it("из публичного списка по ссылке источник сохраняет токен", async () => {
    search.params = { id: "g1", listToken: "tok_1" };
    api.apiRequest.mockImplementation(function answer(path: string) {
      if (path === "/api/v1/me") return Promise.resolve({ ok: true, data: user });
      if (path === "/api/v1/me/gifts/g1") {
        return Promise.resolve({ ok: false, code: "NOT_FOUND", message: "" });
      }
      if (path === "/api/v1/gifts/g1?listToken=tok_1") {
        return Promise.resolve({ ok: true, data: gift() });
      }
      return Promise.resolve({ ok: false, code: "NOT_FOUND", message: "" });
    });
    await mount();

    expect(
      container.querySelector('[data-testid="gift-heart"]')?.getAttribute("href"),
    ).toBe("/gifts/new?from=gift:g1&listToken=tok_1");
  });

  it("на своей странице сердечка нет", async () => {
    api.apiRequest.mockImplementation(function answer(path: string) {
      if (path === "/api/v1/me") return Promise.resolve({ ok: true, data: user });
      if (path === "/api/v1/me/gifts/g1") {
        return Promise.resolve({ ok: true, data: gift({ status: "OPEN" }) });
      }
      return Promise.resolve({ ok: false, code: "NOT_FOUND", message: "" });
    });
    await mount();

    expect(container.querySelector('[data-testid="gift-heart"]')).toBeNull();
  });
});

describe("страница владельца: своё желание", () => {
  function ownerCard(overrides: Partial<GiftCard> = {}): GiftCard {
    return gift({
      status: "OPEN",
      reservedBy: null,
      reservation: undefined,
      visibility: "FRIENDS",
      linkUrl: "https://shop.example/pled",
      ...overrides,
    });
  }

  function respondOwner(card: GiftCard = ownerCard()) {
    api.apiRequest.mockImplementation(function answer(path: string) {
      if (path === "/api/v1/me") return Promise.resolve({ ok: true, data: user });
      if (path === "/api/v1/me/gifts/g1") return Promise.resolve({ ok: true, data: card });
      // The guest route answers a reserved card: the page must never ask it.
      if (path === "/api/v1/gifts/g1") return Promise.resolve({ ok: true, data: gift() });
      return Promise.resolve({ ok: false, code: "NOT_FOUND", message: "Not found" });
    });
  }

  function ownerReads(): number {
    return api.apiRequest.mock.calls.filter(([path]) => path === "/api/v1/me/gifts/g1").length;
  }

  it("видит поля, видимость и «Изменить», без «Куплю сам» и брони", async () => {
    respondOwner();
    await mount();

    expect(text()).toContain("Наушники");
    expect(text()).toContain("https://shop.example/pled");
    expect(text()).toContain("Кто видит");
    expect(text()).toContain("Друзья");
    expect(control("Изменить")).toBeDefined();
    expect(control("Куплю сам")).toBeUndefined();
    expect(control("Снять бронь")).toBeUndefined();
    expect(text()).not.toContain("Бронь");
    expect(text()).not.toContain("Берёт");
    expect(text()).not.toContain("Забронирован");
    // AD-15 (14): only the owner route was read, and nothing redirected.
    expect(ownerReads()).toBe(1);
    expect(giftReads()).toBe(0);
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  /**
   * D-49 / T4.4a: «Изменить» of an open non-secret wish asks the neutral question
   * first — the same `ConfirmDialog` the details layer used to show — and only its
   * «Изменить» opens the form (`EXPERIENCE.md` → «Правка желания»).
   */
  it("«Изменить» сначала спрашивает, и «Изменить» в вопросе открывает форму с его id", async () => {
    respondOwner();
    await mount();

    await click(control("Изменить"));
    await settle();

    expect(navigation.push).not.toHaveBeenCalled();
    expect(dialogElement()?.textContent).toContain("Изменить желание?");
    expect(dialogElement()?.textContent).toContain(
      "Кто-то мог уже забронировать или купить этот подарок. Если вы измените желание, даритель получит уведомление.",
    );

    await click(dialogControl("Изменить"));
    await settle();

    expect(navigation.push).toHaveBeenCalledWith({
      pathname: "/gifts/[id]/edit",
      params: { id: "g1" },
    });
    expect(dialogElement()).toBeNull();
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("«Отмена» вопроса оставляет на странице, форма не открывается", async () => {
    respondOwner();
    await mount();

    await click(control("Изменить"));
    await settle();
    await click(dialogControl("Отмена"));
    await settle();

    expect(dialogElement()).toBeNull();
    expect(navigation.push).not.toHaveBeenCalled();
    expect(text()).toContain("Наушники");
    expect(control("Изменить")).toBeDefined();
  });

  /**
   * AD-15 (14): the page is built from the owner's card, so the question is the same
   * for a booked wish and for an open one — the broken payload below carries a holder
   * that never reaches a single word of the layer.
   */
  it("вопрос одинаков для подложенного забронированного желания и без брони", async () => {
    respondOwner();
    await mount();
    await click(control("Изменить"));
    await settle();
    const openQuestion = dialogElement()?.textContent ?? "";
    await click(dialogControl("Отмена"));
    await settle();

    await act(async () => root.unmount());
    root = createRoot(container);
    respondOwner(
      ownerCard({
        status: "RESERVED",
        reservedBy: { id: "u3", nick: "daria", displayName: "Дарья" },
        reservation: {
          dueAt: DUE_ON,
          phase: "ACTIVE",
          bought: true,
          holderVisibleToOwner: true,
          holderVisibleToOthers: true,
        },
      }),
    );
    await mount();
    await click(control("Изменить"));
    await settle();

    expect(dialogElement()?.textContent).toBe(openQuestion);
    expect(openQuestion).toContain("Изменить желание?");
    expect(openQuestion).not.toContain("Дарья");
    expect(openQuestion).not.toContain("Берёт");
    expect(openQuestion).not.toContain("Куплено");
  });

  /** D-49: a secret wish cannot have been reserved, so it goes straight to the form. */
  it("у секретного желания вопроса нет — сразу форма", async () => {
    respondOwner(ownerCard({ visibility: "SECRET" }));
    await mount();

    await click(control("Изменить"));
    await settle();

    expect(dialogElement()).toBeNull();
    expect(navigation.push).toHaveBeenCalledWith({
      pathname: "/gifts/[id]/edit",
      params: { id: "g1" },
    });
  });

  /**
   * Story 5.3: a closed wish has no edit. The dialog that served the list gated the
   * button the same way; the page keeps the rule now that the dialog is gone
   * (CLE-129, T4.4).
   */
  it("у закрытого желания «Изменить» нет", async () => {
    respondOwner(ownerCard({ status: "CLOSED" }));
    await mount();

    expect(text()).toContain("Наушники");
    expect(control("Изменить")).toBeUndefined();
  });

  it("AD-15: подброшенная бронь в ответе не появляется на странице владельца", async () => {
    // A broken payload: the owner route answers a reserved card with a live
    // holder. The page still reads as an open wish — no pill, no name, no
    // holder's actions (the same second gate the page card keeps).
    respondOwner(
      ownerCard({
        status: "RESERVED",
        reservedBy: { id: "u3", nick: "daria", displayName: "Дарья" },
        reservation: {
          dueAt: DUE_ON,
          phase: "ACTIVE",
          bought: true,
          holderVisibleToOwner: true,
          holderVisibleToOthers: true,
        },
      }),
    );
    await mount();

    expect(text()).not.toContain("Открыт");
    expect(text()).not.toContain("Забронирован");
    expect(text()).not.toContain("Дарья");
    expect(text()).not.toContain("Берёт");
    expect(text()).not.toContain("Куплено");
    expect(control("Снять бронь")).toBeUndefined();
    expect(switchNamed("Купил")).toBeUndefined();
    expect(control("Куплю сам")).toBeUndefined();
    expect(control("Изменить")).toBeDefined();
  });
});

/**
 * Story 6.4 (`DESIGN.md` → «Куда уходит фокус»): a closed layer returns focus to
 * the control that opened it. The screens pass `onClosed` and a ref of the CTA;
 * the layer must stay mounted while it closes for that callback to run.
 */
describe("фокус после закрытия слоёв", () => {
  function opener(label: string): HTMLElement {
    const node = control(label);
    expect(node, `кнопка «${label}»`).toBeDefined();
    node?.focus();
    expect(document.activeElement).toBe(node);
    return node as HTMLElement;
  }

  it("бронь: «Отмена» возвращает фокус на «Куплю сам»", async () => {
    respond(gift({ status: "OPEN", reservation: undefined, reservedBy: null }));
    await mount();

    const cta = opener("Куплю сам");
    await click(cta);
    await settle();
    expect(dialogElement()).not.toBeNull();

    await click(dialogControl("Отмена"));
    await settle(300);

    expect(dialogElement()).toBeNull();
    expect(document.activeElement).toBe(cta);
  });

  it("снятие брони: «Отмена» возвращает фокус на «Снять бронь»", async () => {
    respond(gift());
    await mount();

    const cta = opener("Снять бронь");
    await click(cta);
    await settle();
    expect(dialogElement()).not.toBeNull();

    await click(dialogControl("Отмена"));
    await settle(300);

    expect(dialogElement()).toBeNull();
    expect(document.activeElement).toBe(cta);
  });

  it("продление: «Отмена» возвращает фокус на «Продлить до…»", async () => {
    respond(gift());
    await mount();

    const cta = opener("Продлить до…");
    await click(cta);
    await settle();
    expect(dialogElement()).not.toBeNull();

    await click(dialogControl("Отмена"));
    await settle(300);

    expect(dialogElement()).toBeNull();
    expect(document.activeElement).toBe(cta);
  });

  it("«Купил»: «Отмена» возвращает фокус на «Купил» и ничего не меняет", async () => {
    respond(gift());
    await mount();

    const cta = opener("Купил");
    await click(cta);
    await settle();
    expect(dialogElement()).not.toBeNull();

    await click(dialogControl("Отмена"));
    await settle(300);

    expect(dialogElement()).toBeNull();
    expect(document.activeElement).toBe(cta);
    expect(actionCalls()).toHaveLength(0);
  });

  it("«Подарил»: «Отмена» возвращает фокус на «Подарил» и ничего не меняет", async () => {
    respond(gift());
    await mount();

    const cta = opener("Подарил");
    await click(cta);
    await settle();
    expect(dialogElement()).not.toBeNull();

    await click(dialogControl("Отмена"));
    await settle(300);

    expect(dialogElement()).toBeNull();
    expect(document.activeElement).toBe(cta);
    expect(actionCalls()).toHaveLength(0);
  });
});

/**
 * D-78 / правило 13 `docs/ui-rules.md`: «Назад» со страницы желания называет и
 * открывает экран-источник. Чужой профиль и ссылка-вишлист приходят параметрами
 * карточки, брони — отметкой `from=reservations`; без них остаётся свой вишлист.
 */
describe("страница желания: «назад» к списку-источнику", () => {
  function backLink(): HTMLElement | null {
    return (
      Array.from(document.querySelectorAll<HTMLElement>("[data-href]")).find(function isBack(node) {
        const label = node.textContent ?? "";
        return label === "Назад к списку желаний" || label === "К броням";
      }) ?? null
    );
  }

  it("из чужого профиля — «Назад к списку желаний» на /u/{ник владельца}", async () => {
    search.params = { id: "g1", ownerNick: "anya" };
    respond(gift());
    await mount();

    const link = backLink();
    expect(link?.getAttribute("data-href")).toBe("/u/anya");
    expect(link?.textContent).toBe("Назад к списку желаний");
  });

  it("из списка по ссылке — на /wishlist/{token}", async () => {
    search.params = { id: "g1", listToken: "tok_1" };
    api.apiRequest.mockImplementation(function answer(path: string) {
      if (path === "/api/v1/me") return Promise.resolve({ ok: true, data: user });
      if (path === "/api/v1/me/gifts/g1") {
        return Promise.resolve({ ok: false, code: "NOT_FOUND", message: "Not found" });
      }
      if (path.startsWith("/api/v1/gifts/g1")) {
        return Promise.resolve({ ok: true, data: gift() });
      }
      return Promise.resolve({ ok: false, code: "NOT_FOUND", message: "Not found" });
    });
    await mount();

    expect(backLink()?.getAttribute("data-href")).toBe("/wishlist/tok_1");
    expect(backLink()?.textContent).toBe("Назад к списку желаний");
  });

  it("из «Моих броней» — «К броням» и /reservations", async () => {
    search.params = { id: "g1", from: "reservations" };
    respond(gift());
    await mount();

    expect(backLink()?.getAttribute("data-href")).toBe("/reservations");
    expect(backLink()?.textContent).toBe("К броням");
  });

  it("у владельца без источника — свой вишлист /u/{свой ник}", async () => {
    api.apiRequest.mockImplementation(function answer(path: string) {
      if (path === "/api/v1/me") return Promise.resolve({ ok: true, data: user });
      if (path === "/api/v1/me/gifts/g1") {
        return Promise.resolve({ ok: true, data: gift({ reservation: undefined }) });
      }
      return Promise.resolve({ ok: false, code: "NOT_FOUND", message: "Not found" });
    });
    await mount();

    expect(backLink()?.getAttribute("data-href")).toBe("/u/anna");
    expect(backLink()?.textContent).toBe("Назад к списку желаний");
  });

  /** A click on the back link, with browser modifiers when the case needs them. */
  async function pressBack(overrides: MouseEventInit = {}) {
    const link = backLink();
    expect(link).not.toBeNull();
    await act(async () => {
      link?.dispatchEvent(new MouseEvent("click", { bubbles: true, ...overrides }));
    });
  }

  /**
   * CLE-150 (п. 22 ревью): чужое желание из уведомления или вставленной ссылки не
   * имеет списка-источника, поэтому «/» — не тот список. Обычный левый клик идёт по
   * истории, а без неё — на главную; `href` остаётся `/` для Ctrl/Cmd и новой вкладки.
   */
  it("чужое желание без источника: левый клик возвращает по истории", async () => {
    respond(gift());
    navigation.canGoBack.mockReturnValue(true);
    await mount();

    expect(backLink()?.getAttribute("data-href")).toBe("/");
    await pressBack();

    expect(navigation.back).toHaveBeenCalledTimes(1);
    expect(navigation.navigate).not.toHaveBeenCalled();
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("чужое желание без источника и без истории — на главную", async () => {
    respond(gift());
    navigation.canGoBack.mockReturnValue(false);
    await mount();

    await pressBack();

    expect(navigation.navigate).toHaveBeenCalledWith("/");
    expect(navigation.back).not.toHaveBeenCalled();
  });

  it("чужое желание без источника: Ctrl/Cmd-клик остаётся браузеру", async () => {
    respond(gift());
    navigation.canGoBack.mockReturnValue(true);
    await mount();

    await pressBack({ ctrlKey: true });

    expect(navigation.back).not.toHaveBeenCalled();
    expect(navigation.navigate).not.toHaveBeenCalled();
  });

  it("у владельца без источника клик не подменяет ссылку историей", async () => {
    api.apiRequest.mockImplementation(function answer(path: string) {
      if (path === "/api/v1/me") return Promise.resolve({ ok: true, data: user });
      if (path === "/api/v1/me/gifts/g1") {
        return Promise.resolve({
          ok: true,
          data: gift({ status: "OPEN", reservation: undefined, reservedBy: null }),
        });
      }
      return Promise.resolve({ ok: false, code: "NOT_FOUND", message: "Not found" });
    });
    navigation.canGoBack.mockReturnValue(true);
    await mount();

    await pressBack();

    expect(backLink()?.getAttribute("data-href")).toBe("/u/anna");
    expect(navigation.back).not.toHaveBeenCalled();
    expect(navigation.navigate).not.toHaveBeenCalled();
  });
});
