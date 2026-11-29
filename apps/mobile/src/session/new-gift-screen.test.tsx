// @vitest-environment happy-dom
import type { GiftCard } from "@gift-list/contracts";
import { breakpoints, spacing } from "@gift-list/ui";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "@/session/auth-context";
import { controls, dialogElement, escape, settle, typeInto } from "@/test/dom";
import { declarationsFor, findByPaint, paintedSpace, paintedValue } from "@/test/tamagui-css";
import { pageGutter } from "@/ui/card-grid";
import NewGiftScreen from "../../app/(app)/gifts/new";

/**
 * W12.17: the create screen lays itself out with the Tamagui media clause
 * `$page-gutter medium:$page-gutter-lg` instead of `useWindowDimensions` +
 * `pageGutter(width)`. There is no card grid here, so the window width is never
 * read in JS. Widths are checked against the CSS Tamagui actually generated (see
 * `@/test/tamagui-css`), not against a browser layout.
 */

/** The counter proves the screen never asks React Native for the window width. */
const dimensions = vi.hoisted(() => ({ calls: 0 }));

const api = vi.hoisted(() => ({ apiRequest: vi.fn() }));
const gifts = vi.hoisted(() => ({ createGift: vi.fn() }));
const tagApi = vi.hoisted(() => ({ fetchTagCatalog: vi.fn() }));
const store = vi.hoisted(() => ({ clearSessionToken: vi.fn() }));
const zone = vi.hoisted(() => ({ deviceTimeZone: vi.fn() }));
const platform = vi.hoisted(() => ({ os: "android" as "android" | "web" }));
/** `/gifts/new?from=…&collectionId=…` as expo-router hands the query to the screen. */
const route = vi.hoisted(() => ({ params: {} as Record<string, string> }));
const navigation = vi.hoisted(() => ({
  replace: vi.fn(),
  dismissTo: vi.fn(),
  back: vi.fn(),
  canGoBack: vi.fn(),
}));
/**
 * The vendored React Navigation contract the discard guard sits on. The navigator
 * keeps the `enabled` and the callback of the LAST COMMITTED render, so a state
 * update in the same tick is too late: a blocked removal stays blocked until that
 * value changes, and only the callback's `repeat` lets the action through at
 * once. `router.back()`, `dismissTo` and `replace` all remove this screen, so the
 * router mock asks this guard before a removal runs.
 */
const guard = vi.hoisted(() => {
  type Action = { type: string; payload?: unknown };
  type Callback = (event: { data: { action: Action }; repeat: () => void }) => void;

  let enabled = false;
  let callback: Callback | null = null;
  const dispatched: Action[] = [];

  function attemptRemove(action: Action): void {
    if (!enabled) {
      dispatched.push(action);
      return;
    }
    if (!callback) throw new Error("removePrevented без callback");
    callback({
      data: { action },
      repeat: () => {
        // The real hook turns prevention off synchronously, so the replay runs.
        enabled = false;
        dispatched.push(action);
      },
    });
  }

  return {
    register(nextEnabled: boolean, nextCallback: Callback): void {
      enabled = nextEnabled;
      callback = nextCallback;
    },
    useNavigation() {
      return { dispatch: attemptRemove };
    },
    attemptRemove,
    enabled: () => enabled,
    /** The removals that really went through, in order. */
    dispatched: () => dispatched,
    reset(): void {
      enabled = false;
      callback = null;
      dispatched.length = 0;
    },
  };
});

vi.mock("@/api/client", () => api);
// The screen under test is the create flow only: the api module's own mapping is
// covered by its callers, so the screen test drives `createGift` directly.
vi.mock("@/api/my-gifts", () => gifts);
vi.mock("@/api/tags", () => tagApi);
vi.mock("@/platform/session-token", () => store);
vi.mock("@/session/device-time-zone", () => zone);
vi.mock("react-native", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-native")>();
  function useWindowDimensions() {
    dimensions.calls += 1;
    return actual.useWindowDimensions();
  }
  return { ...actual, useWindowDimensions };
});
// The discard dialog draws its close cross with `expo-symbols`; decorative.
vi.mock("expo-symbols", async () => {
  const React = await import("react");
  return {
    SymbolView: () => React.createElement("span", { "data-testid": "close-icon" }),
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
  useLocalSearchParams: () => route.params,
}));
// `usePreventRemove` is mocked to the navigator's own contract: every render
// reports the current `enabled` and the callback a blocked removal calls, and the
// router's removals go through `guard.attemptRemove`.
vi.mock("expo-router/react-navigation", () => ({
  usePreventRemove: guard.register,
  useNavigation: guard.useNavigation,
}));
vi.mock("react-native-safe-area-context", async () => {
  const React = await import("react");
  return {
    SafeAreaView: ({ children }: { children?: React.ReactNode }) =>
      React.createElement("div", null, children),
    // D-84 п. 18: the wide skeleton is a CSS grid on the web; the insets stay mocked
    // for the phone's card width.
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

const created: GiftCard = {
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
  status: "OPEN",
  reservedBy: null,
  reservationLabel: null,
  ownerAction: null,
};

/** `/api/v1/me` answers with the session; the sign-out call answers with success. */
function signedIn() {
  api.apiRequest.mockImplementation((path: string) =>
    Promise.resolve(
      path === "/api/v1/me" ? { ok: true, data: user } : { ok: true, data: { signedOut: true } },
    ),
  );
}

/** The session is alive, but the sign-out request has no connection. */
function signOutFails() {
  api.apiRequest.mockImplementation((path: string) =>
    Promise.resolve(
      path === "/api/v1/session"
        ? { ok: false, network: true }
        : path === "/api/v1/me"
          ? { ok: true, data: user }
          : { ok: true, data: { signedOut: true } },
    ),
  );
}

let root: Root;
let container: HTMLElement;

/** Everything on screen, layers included: a `Dialog` is portalled outside the container. */
function text(): string {
  return document.body.textContent ?? "";
}

function field(label: string): HTMLInputElement {
  const input = Array.from(container.querySelectorAll<HTMLInputElement>("input, textarea")).find(
    (node) => node.getAttribute("aria-label") === label,
  );
  expect(input, `поле «${label}»`).toBeDefined();
  return input as HTMLInputElement;
}

/** The field box: its label, input and the inline message under it. */
function fieldText(label: string): string {
  return field(label).parentElement?.textContent ?? "";
}

/** Controlled input: set the value past React's tracker, then let React see the `input` event. */
async function type(label: string, value: string) {
  const input = field(label);
  await typeInto(input, value);
}

function button(label: string): HTMLElement | undefined {
  return controls(document).find((node) =>
    (node.textContent ?? "").includes(label),
  );
}

async function press(label: string) {
  const target = button(label);
  expect(target, `кнопка «${label}»`).toBeDefined();
  await act(async () => {
    target?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await settle(10);
}

/** UI4: the custom-tag field is hidden until the «Свой тег» chip opens it. */
async function openCustomTag() {
  await press("Свой тег");
}

/** A button inside the open confirm dialog: «Отмена» exists twice on a dirty form. */
function dialogButton(label: string): HTMLElement | undefined {
  const dialog = dialogElement();
  if (!dialog) return undefined;
  return controls(dialog).find((node) =>
    (node.textContent ?? "").includes(label),
  );
}

async function pressInDialog(label: string) {
  const target = dialogButton(label);
  expect(target, `кнопка «${label}» в диалоге`).toBeDefined();
  await act(async () => {
    target?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await settle(10);
}

/** A dialog button by its accessible name: the close cross has no visible text. */
function dialogLabeled(label: string): HTMLElement | undefined {
  const dialog = dialogElement();
  if (!dialog) return undefined;
  return controls(dialog).find(
    (node) => node.getAttribute("aria-label") === label,
  );
}

async function pressInDialogLabeled(label: string) {
  const target = dialogLabeled(label);
  expect(target, `кнопка «${label}» в диалоге`).toBeDefined();
  await act(async () => {
    target?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await settle(10);
}

/** Esc reaches the open layer from the document, as in the browser. */
async function escapeDialog() {
  await act(async () => {
    escape();
  });
  await settle(10);
}

async function mount() {
  await act(async () => {
    root.render(
      <AuthProvider>
        <NewGiftScreen />
      </AuthProvider>,
    );
  });
}

/** A blocked navigation action, as the navigator hands it to `usePreventRemove`. */
const goBack = { type: "GO_BACK" };

/** System back: the navigator tries to remove the screen and the guard sees it. */
async function systemBack() {
  await act(async () => guard.attemptRemove(goBack));
}

/** The browser's own Back: it changes the entry first, then the page hears about it. */
async function browserBack() {
  await act(async () => {
    window.history.back();
  });
}

/**
 * expo-router after the browser's Back has moved the page to the list: it
 * restores that entry's saved screen, which removes this one, so the navigator
 * asks the guard first. A refused removal puts the browser back on the form's
 * entry — the "съеденный" exit this suite guards against.
 */
async function routerRestoresPreviousPage() {
  const before = guard.dispatched().length;
  await act(async () => {
    guard.attemptRemove({ type: "POP" });
  });
  if (guard.dispatched().length > before) return;
  await act(async () => {
    window.history.go(1);
  });
}

/**
 * `/gifts/new` opened from the list in the browser: the form's entry sits on top
 * of the list's. The guard's own copy is pushed on top when the form turns dirty.
 */
function listThenForm() {
  platform.os = "web";
  window.history.replaceState({ id: "list" }, "", "/");
  window.history.pushState({ id: "form" }, "", "/gifts/new");
}

beforeEach(() => {
  vi.resetAllMocks();
  guard.reset();
  dimensions.calls = 0;
  platform.os = "android";
  route.params = {};
  zone.deviceTimeZone.mockReturnValue("Europe/Minsk");
  // Story 2.5: the form asks for the fixed catalogue on mount; an empty one is
  // a normal state and tag tests override this answer.
  tagApi.fetchTagCatalog.mockResolvedValue({ ok: true, tags: [] });
  // A direct link left nothing to go back to: the screen replaces itself with the list.
  navigation.canGoBack.mockReturnValue(false);
  // A router call that removes this screen is a removal like the system back.
  navigation.back.mockImplementation(() => guard.attemptRemove({ type: "GO_BACK" }));
  navigation.dismissTo.mockImplementation((target: unknown) =>
    guard.attemptRemove({ type: "POP_TO", payload: target }),
  );
  navigation.replace.mockImplementation((target: unknown) =>
    guard.attemptRemove({ type: "REPLACE", payload: target }),
  );
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

describe("новое желание: гейт сессии", () => {
  it("пока сессия неизвестна, показывает общий экран загрузки, а не пустую страницу", async () => {
    api.apiRequest.mockReturnValue(new Promise(() => {}));
    await mount();

    expect(navigation.replace).not.toHaveBeenCalled();
    const region = container.querySelector('[data-testid="session-loading"]');
    expect(region).not.toBeNull();
    expect(region?.getAttribute("aria-busy")).toBe("true");
    expect(region?.getAttribute("aria-label")).toBe("Загружаем");
    expect(container.querySelectorAll('[data-testid="wish-card-skeleton"]')).toHaveLength(1);
  });

  it("аноним уходит на вход с возвратом в форму", async () => {
    api.apiRequest.mockResolvedValue({ ok: false, code: "UNAUTHENTICATED", message: "" });
    await mount();

    expect(navigation.replace).toHaveBeenCalledWith({
      pathname: "/login",
      params: { next: "/gifts/new" },
    });
    // Until the redirect lands the page still says «Загружаем», not blank.
    expect(container.querySelector('[data-testid="session-loading"]')).not.toBeNull();
  });

  it("обрыв сети при проверке сессии: экран ошибки с «Повторить», без входа", async () => {
    api.apiRequest.mockResolvedValue({ ok: false, network: true });
    await mount();

    expect(navigation.replace).not.toHaveBeenCalled();
    expect(container.querySelector('[data-testid="session-error"]')).not.toBeNull();
    expect(text()).toContain("Нет связи с сервером");
  });
});

describe("новое желание: форма", () => {
  it("рисует заголовок, поля и кнопку создания", async () => {
    signedIn();
    await mount();

    expect(text()).toContain("Новое желание");
    expect(container.querySelector('[data-testid="page-footer"]')).not.toBeNull();
    expect(text()).toContain("Название");
    expect(text()).toContain("Кто видит");
    expect(text()).toContain("Сколько раз можно дарить");
    expect(button("Добавить желание")).toBeDefined();
    // Story 2.5/D-25: a new wish is single by default.
    const single = container.querySelector('[role="radio"][aria-label="Один раз"]');
    expect(single?.getAttribute("aria-checked")).toBe("true");
    const unlimited = container.querySelector(
      '[role="radio"][aria-label="Можно дарить снова"]',
    );
    expect(unlimited?.getAttribute("aria-checked")).toBe("false");
  });

  it("выбранный «Можно дарить снова» уходит в createGift как UNLIMITED", async () => {
    signedIn();
    gifts.createGift.mockResolvedValue({ ok: true, gift: { ...created, quantity: "UNLIMITED" } });
    await mount();

    await type("Название", "Наушники");
    await press("Можно дарить снова");
    await press("Добавить желание");

    expect(gifts.createGift).toHaveBeenCalledTimes(1);
    expect(gifts.createGift).toHaveBeenCalledWith(
      expect.objectContaining({ quantity: "UNLIMITED" }),
    );
  });

  it("фиксированные и свой теги уходят в createGift явным tags", async () => {
    signedIn();
    tagApi.fetchTagCatalog.mockResolvedValue({
      ok: true,
      tags: [
        { id: "tag_dream", slug: "dream", label: "мечта" },
        { id: "tag_need", slug: "need-now", label: "нужно сейчас" },
      ],
    });
    gifts.createGift.mockResolvedValue({ ok: true, gift: created });
    await mount();

    await type("Название", "Наушники");
    await press("мечта");
    await openCustomTag();
    await type("Свой тег", "  своё  ");
    await press("Добавить тег");
    await press("Добавить желание");

    expect(gifts.createGift).toHaveBeenCalledTimes(1);
    expect(gifts.createGift).toHaveBeenCalledWith(
      expect.objectContaining({
        tags: [{ catalogId: "tag_dream" }, { text: "своё" }],
      }),
    );
    expect(navigation.dismissTo).toHaveBeenCalledWith({
      pathname: "/u/[nick]",
      params: { nick: "anya", toast: "gift_created" },
    });
  });

  /**
   * CLE-79/D3: the same `tags.N.catalogId` envelope comes back from create, so the
   * screen must word the stale tag the same way instead of the generic hint.
   */
  it("устаревший фиксированный тег: VALIDATION tags.0.catalogId говорит «Такого тега больше нет»", async () => {
    signedIn();
    tagApi.fetchTagCatalog.mockResolvedValue({
      ok: true,
      tags: [{ id: "tag_dream", slug: "dream", label: "мечта" }],
    });
    gifts.createGift.mockResolvedValue({
      ok: false,
      code: "VALIDATION",
      message: "A fixed tag id is not in the catalog",
      field: "tags.0.catalogId",
    });
    await mount();

    await type("Название", "Наушники");
    await press("мечта");
    await press("Добавить желание");

    expect(text()).toContain("Такого тега больше нет в списке. Уберите его и попробуйте снова.");
    expect(text()).not.toContain("Проверьте теги: до 20 символов и без повторов.");
    expect(text()).not.toContain("A fixed tag id is not in the catalog");
    expect(
      container
        .querySelector('[role="checkbox"][aria-label="мечта"]')
        ?.getAttribute("aria-invalid"),
    ).toBe("true");
    expect(field("Название").value).toBe("Наушники");
    expect(navigation.dismissTo).not.toHaveBeenCalled();
  });

  it("пустой каталог: свой тег всё равно добавляется и уходит", async () => {
    signedIn();
    tagApi.fetchTagCatalog.mockResolvedValue({ ok: true, tags: [] });
    gifts.createGift.mockResolvedValue({ ok: true, gift: created });
    await mount();

    expect(text()).toContain("Сейчас нет доступных фиксированных тегов.");

    await type("Название", "Наушники");
    await openCustomTag();
    await type("Свой тег", "своё");
    await press("Добавить тег");
    await press("Добавить желание");

    expect(gifts.createGift).toHaveBeenCalledWith(
      expect.objectContaining({ tags: [{ text: "своё" }] }),
    );
  });

  it("пока каталог грузится, форма и «Свой тег» на месте", async () => {
    signedIn();
    tagApi.fetchTagCatalog.mockReturnValue(new Promise(() => {}));
    await mount();

    expect(text()).toContain("Загружаем теги…");
    // UI4: the trigger is always there; the field appears after a press.
    expect(button("Свой тег")).toBeDefined();
    expect(container.querySelector('input[aria-label="Свой тег"]')).toBeNull();
    await openCustomTag();
    expect(field("Свой тег")).toBeDefined();
    expect(button("Добавить тег")).toBeDefined();
  });

  it("ошибка каталога не мешает создать желание со своим тегом", async () => {
    signedIn();
    tagApi.fetchTagCatalog.mockResolvedValue({ ok: false, network: true });
    gifts.createGift.mockResolvedValue({ ok: true, gift: created });
    await mount();

    expect(text()).toContain(
      "Не получилось загрузить теги. Свои теги всё равно можно добавить.",
    );

    await type("Название", "Наушники");
    await openCustomTag();
    await type("Свой тег", "своё");
    await press("Добавить тег");
    await press("Добавить желание");

    expect(gifts.createGift).toHaveBeenCalledWith(
      expect.objectContaining({ tags: [{ text: "своё" }] }),
    );
  });

  it("успех: шлёт GiftInput и уводит к списку с одноразовым параметром toast", async () => {
    signedIn();
    gifts.createGift.mockResolvedValue({ ok: true, gift: created });
    await mount();

    await type("Название", "Наушники");
    await type("Цена (необязательно)", "250");
    await press("Добавить желание");

    expect(gifts.createGift).toHaveBeenCalledTimes(1);
    expect(gifts.createGift).toHaveBeenCalledWith({
      title: "Наушники",
      description: null,
      linkUrl: null,
      priceAmount: 25000,
      priceCurrency: "USD",
      visibility: "PUBLIC",
      quantity: "SINGLE",
      expiresOn: null,
    });
    // The screen unmounts on the way back, so the confirmation is the list's to show.
    expect(text()).not.toContain("Добавлено в вишлист");
    expect(navigation.dismissTo).toHaveBeenCalledTimes(1);
    expect(navigation.dismissTo).toHaveBeenCalledWith({
      pathname: "/u/[nick]",
      params: { nick: "anya", toast: "gift_created" },
    });
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("пустое название: createGift не зовётся и ухода к списку нет", async () => {
    signedIn();
    await mount();

    await press("Добавить желание");

    // The form owns the rule; the screen must not reach the API without a title.
    expect(gifts.createGift).not.toHaveBeenCalled();
    expect(fieldText("Название")).toContain("Напишите, что вы хотите.");
    expect(navigation.dismissTo).not.toHaveBeenCalled();
  });

  it("VALIDATION: ошибка появляется у поля, форма остаётся с введённым", async () => {
    signedIn();
    gifts.createGift.mockResolvedValue({
      ok: false,
      code: "VALIDATION",
      message: "Invalid input",
      field: "title",
    });
    await mount();

    await type("Название", "Наушники");
    await press("Добавить желание");

    expect(fieldText("Название")).toContain("Напишите, что вы хотите.");
    expect(field("Название").value).toBe("Наушники");
    expect(text()).not.toContain("Не получилось. Попробуйте ещё раз.");
    expect(navigation.dismissTo).not.toHaveBeenCalled();
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("413: причина локализуется, сырой текст сервера не показывается", async () => {
    signedIn();
    gifts.createGift.mockResolvedValue({
      ok: false,
      code: "VALIDATION",
      message: "Payload too large",
      reason: "PAYLOAD_TOO_LARGE",
    });
    await mount();

    await type("Название", "Наушники");
    await press("Добавить желание");

    expect(text()).toContain("Слишком большой запрос. Сократите текст и попробуйте ещё раз.");
    expect(text()).not.toContain("Payload too large");
    expect(text()).not.toContain("Не получилось сохранить. Попробуйте ещё раз.");
    expect(field("Название").value).toBe("Наушники");
    expect(navigation.dismissTo).not.toHaveBeenCalled();
  });

  it("401: гасит сессию и уводит на вход с возвратом в форму и причиной", async () => {
    signedIn();
    gifts.createGift.mockResolvedValue({ ok: false, code: "UNAUTHENTICATED", message: "" });
    await mount();

    await type("Название", "Наушники");
    await press("Добавить желание");

    expect(store.clearSessionToken).toHaveBeenCalledTimes(1);
    expect(navigation.replace).toHaveBeenCalledWith({
      pathname: "/login",
      params: { next: "/gifts/new", reason: "session_expired" },
    });
  });

  it("обрыв сети: toast и форма с прежними значениями", async () => {
    signedIn();
    gifts.createGift.mockResolvedValue({ ok: false, network: true });
    await mount();

    await type("Название", "Наушники");
    await press("Добавить желание");

    expect(text()).toContain("Нет соединения. Попробуйте ещё раз.");
    expect(field("Название").value).toBe("Наушники");
    expect(button("Добавить желание")).toBeDefined();
    expect(navigation.dismissTo).not.toHaveBeenCalled();
  });

  it("ответ не по контракту: общий toast и форма на месте", async () => {
    signedIn();
    gifts.createGift.mockResolvedValue({ ok: false, invalid: true });
    await mount();

    await type("Название", "Наушники");
    await press("Добавить желание");

    expect(text()).toContain("Не получилось. Попробуйте ещё раз.");
    expect(field("Название").value).toBe("Наушники");
    expect(navigation.dismissTo).not.toHaveBeenCalled();
  });

  it("пока запрос идёт, кнопка недоступна и второй тап не шлёт второй запрос", async () => {
    signedIn();
    gifts.createGift.mockReturnValue(new Promise(() => {}));
    await mount();

    await type("Название", "Наушники");
    await press("Добавить желание");

    const submit = button("Добавить желание");
    expect((submit as HTMLButtonElement).disabled).toBe(false);
    expect(submit?.getAttribute("aria-disabled")).toBe("true");
    expect(gifts.createGift).toHaveBeenCalledTimes(1);

    await act(async () => {
      submit?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(gifts.createGift).toHaveBeenCalledTimes(1);
  });
});

const ideaSource = {
  id: "i1",
  collectionId: "c1",
  title: "Термос",
  description: "Держит тепло сутки",
  linkUrl: "https://shop.example/termos",
  imageUrl: null,
  priceAmount: 2500,
  priceCurrency: "EUR",
  tags: [{ catalogId: "tag_dream", label: "мечта" }],
};

/** The session is alive and one source path answers with `data`; every other answer is benign. */
function signedInWithSource(path: string, data: unknown) {
  api.apiRequest.mockImplementation((requestPath: string) =>
    Promise.resolve(
      requestPath === "/api/v1/me"
        ? { ok: true, data: user }
        : requestPath === path
          ? { ok: true, data }
          : { ok: true, data: { signedOut: true } },
    ),
  );
}

describe("новое желание: предзаполнение из источника (D-75)", () => {
  it("идея подборки: читает пару (подборка, идея) и заполняет форму", async () => {
    route.params = { from: "collection-item:i1", collectionId: "c1" };
    signedInWithSource("/api/v1/collections/c1/items/i1", ideaSource);
    await mount();

    expect(api.apiRequest).toHaveBeenCalledWith("/api/v1/collections/c1/items/i1");
    expect(field("Название").value).toBe("Термос");
    expect(field("Описание (необязательно)").value).toBe("Держит тепло сутки");
    expect(field("Ссылка (необязательно)").value).toBe("https://shop.example/termos");
    expect(field("Цена (необязательно)").value).toBe("25");
    expect(text()).toContain("мечта");
    expect(container.querySelector('[data-testid="gift-source-tags-trimmed"]')).toBeNull();
    expect(container.querySelector('[data-testid="gift-source-unavailable"]')).toBeNull();
  });

  it("чужое желание: источник читается тем же ответом, который видит зритель", async () => {
    route.params = { from: "gift:g1" };
    signedInWithSource("/api/v1/gifts/g1", {
      ...created,
      title: "Клавиатура",
      description: null,
      linkUrl: "https://shop.example/keeb",
      priceAmount: 9900,
      priceCurrency: "USD",
      tags: [{ catalogId: null, label: "своё" }],
    });
    await mount();

    expect(api.apiRequest).toHaveBeenCalledWith("/api/v1/gifts/g1");
    expect(field("Название").value).toBe("Клавиатура");
    expect(field("Ссылка (необязательно)").value).toBe("https://shop.example/keeb");
    expect(field("Цена (необязательно)").value).toBe("99");
    expect(text()).toContain("своё");
  });

  it("желание публичного списка читается с токеном ссылки", async () => {
    route.params = { from: "gift:g1", listToken: "tok_1" };
    signedInWithSource("/api/v1/gifts/g1?listToken=tok_1", {
      ...created,
      title: "Клавиатура",
      description: null,
      linkUrl: null,
      priceAmount: null,
      priceCurrency: null,
      tags: [],
    });
    await mount();

    expect(api.apiRequest).toHaveBeenCalledWith("/api/v1/gifts/g1?listToken=tok_1");
    expect(field("Название").value).toBe("Клавиатура");
  });

  it("лишние теги источника отбрасываются и форма объясняет почему", async () => {
    route.params = { from: "collection-item:i1", collectionId: "c1" };
    signedInWithSource("/api/v1/collections/c1/items/i1", {
      ...ideaSource,
      tags: [
        { catalogId: "tag_1", label: "один" },
        { catalogId: "tag_2", label: "два" },
        { catalogId: "tag_3", label: "три" },
        { catalogId: "tag_4", label: "четыре" },
        { catalogId: "tag_5", label: "пять" },
        { catalogId: "tag_6", label: "шесть" },
      ],
    });
    await mount();

    const hint = container.querySelector('[data-testid="gift-source-tags-trimmed"]');
    expect(hint?.textContent).toContain("до 5 тегов");
    expect(hint?.textContent).toContain("до 20 символов");
    expect(text()).toContain("пять");
    expect(text()).not.toContain("шесть");
  });

  it("пока источник читается, вместо формы — строка загрузки", async () => {
    route.params = { from: "collection-item:i1", collectionId: "c1" };
    api.apiRequest.mockImplementation((requestPath: string) =>
      Promise.resolve(
        requestPath === "/api/v1/me" ? { ok: true, data: user } : new Promise(() => {}),
      ),
    );
    await mount();

    expect(container.querySelector('[data-testid="gift-source-loading"]')?.textContent).toBe(
      "Заполняем из источника…",
    );
    expect(container.querySelector('input[aria-label="Название"]')).toBeNull();
  });

  it("источник стал недоступен: строка-подсказка над пустой формой, сохранение обычное", async () => {
    route.params = { from: "collection-item:i1", collectionId: "c1" };
    api.apiRequest.mockImplementation((requestPath: string) =>
      Promise.resolve(
        requestPath === "/api/v1/me"
          ? { ok: true, data: user }
          : { ok: false, code: "NOT_FOUND", message: "" },
      ),
    );
    await mount();

    const hint = container.querySelector('[data-testid="gift-source-unavailable"]');
    expect(hint?.textContent).toBe("Не удалось подтянуть данные — заполните вручную");
    expect(field("Название").value).toBe("");
    expect(container.querySelector('[data-testid="gift-source-loading"]')).toBeNull();
    expect(text()).not.toContain("Не получилось взять");

    // Flow 19: the form stays a plain create form and saves as usual.
    gifts.createGift.mockResolvedValue({ ok: true, gift: created });
    await type("Название", "Наушники");
    await press("Добавить желание");

    expect(gifts.createGift).toHaveBeenCalledTimes(1);
    expect(gifts.createGift).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Наушники" }),
    );
    expect(navigation.dismissTo).toHaveBeenCalledWith({
      pathname: "/u/[nick]",
      params: { nick: "anya", toast: "gift_created" },
    });
  });

  it("адрес без подборки: идею не читает и открывает пустую форму", async () => {
    route.params = { from: "collection-item:i1" };
    signedIn();
    await mount();

    expect(api.apiRequest).not.toHaveBeenCalledWith(
      "/api/v1/collections/c1/items/i1",
    );
    expect(field("Название").value).toBe("");
    expect(container.querySelector('[data-testid="gift-source-unavailable"]')).not.toBeNull();
  });

  it("без источника формы строка о недоступном источнике не появляется", async () => {
    signedIn();
    await mount();

    expect(container.querySelector('[data-testid="gift-source-unavailable"]')).toBeNull();
  });

  it("аноним возвращается после входа к тому же источнику", async () => {
    route.params = { from: "collection-item:i1", collectionId: "c1" };
    api.apiRequest.mockResolvedValue({ ok: false, code: "UNAUTHENTICATED", message: "" });
    await mount();

    expect(navigation.replace).toHaveBeenCalledWith({
      pathname: "/login",
      params: { next: "/gifts/new?from=collection-item%3Ai1&collectionId=c1" },
    });
  });

  it("аноним возвращается после входа к желанию публичного списка с токеном", async () => {
    route.params = { from: "gift:g1", listToken: "tok_1" };
    api.apiRequest.mockResolvedValue({ ok: false, code: "UNAUTHENTICATED", message: "" });
    await mount();

    expect(navigation.replace).toHaveBeenCalledWith({
      pathname: "/login",
      params: { next: "/gifts/new?from=gift%3Ag1&listToken=tok_1" },
    });
  });
});

describe("новое желание: отмена", () => {
  it("чистая форма: сразу назад, без вопроса", async () => {
    signedIn();
    navigation.canGoBack.mockReturnValue(true);
    await mount();

    await press("Отмена");

    expect(guard.dispatched()).toEqual([{ type: "GO_BACK" }]);
    expect(navigation.back).toHaveBeenCalledTimes(1);
    expect(navigation.dismissTo).not.toHaveBeenCalled();
    expect(text()).not.toContain("Сохранить изменения?");
  });

  it("чистая форма без истории: уводит к списку", async () => {
    signedIn();
    await mount();

    await press("Отмена");

    expect(navigation.back).not.toHaveBeenCalled();
    expect(navigation.dismissTo).toHaveBeenCalledWith({
      pathname: "/u/[nick]",
      params: { nick: "anya" },
    });
    expect(guard.dispatched()).toEqual([
      { type: "POP_TO", payload: { pathname: "/u/[nick]", params: { nick: "anya" } } },
    ]);
    expect(text()).not.toContain("Сохранить изменения?");
  });

  it("после правки отмена спрашивает и не уводит", async () => {
    signedIn();
    navigation.canGoBack.mockReturnValue(true);
    await mount();

    await type("Название", "Наушники");
    await press("Отмена");

    expect(text()).toContain("Сохранить изменения?");
    expect(field("Название").value).toBe("Наушники");
    expect(navigation.back).not.toHaveBeenCalled();
    expect(navigation.dismissTo).not.toHaveBeenCalled();
  });

  it("крестик «Закрыть» прячет вопрос и оставляет введённое", async () => {
    signedIn();
    navigation.canGoBack.mockReturnValue(true);
    await mount();

    await type("Название", "Наушники");
    await press("Отмена");
    await pressInDialogLabeled("Закрыть");

    expect(text()).not.toContain("Сохранить изменения?");
    expect(field("Название").value).toBe("Наушники");
    expect(button("Добавить желание")).toBeDefined();
    expect(navigation.back).not.toHaveBeenCalled();
    expect(navigation.dismissTo).not.toHaveBeenCalled();
  });

  it("«Не сохранять» уводит назад и не спрашивает снова", async () => {
    signedIn();
    navigation.canGoBack.mockReturnValue(true);
    await mount();

    await type("Название", "Наушники");
    await press("Отмена");
    // The navigator still holds the guarded registration of the last render: the
    // dialog's answer must not be stopped by it a second time.
    expect(guard.enabled()).toBe(true);
    await pressInDialog("Не сохранять");

    expect(guard.dispatched()).toEqual([{ type: "GO_BACK" }]);
    expect(navigation.back).toHaveBeenCalledTimes(1);
    expect(navigation.dismissTo).not.toHaveBeenCalled();
    expect(text()).not.toContain("Сохранить изменения?");
    expect(gifts.createGift).not.toHaveBeenCalled();
  });

  it("«Не сохранять» без истории уводит к списку и не спрашивает снова", async () => {
    signedIn();
    await mount();

    await type("Название", "Наушники");
    await press("Отмена");
    expect(guard.enabled()).toBe(true);
    await pressInDialog("Не сохранять");

    expect(navigation.back).not.toHaveBeenCalled();
    expect(navigation.dismissTo).toHaveBeenCalledWith({
      pathname: "/u/[nick]",
      params: { nick: "anya" },
    });
    expect(guard.dispatched()).toEqual([
      { type: "POP_TO", payload: { pathname: "/u/[nick]", params: { nick: "anya" } } },
    ]);
    expect(text()).not.toContain("Сохранить изменения?");
  });

  it("пока запрос идёт, отмена не спрашивает и не уводит", async () => {
    signedIn();
    navigation.canGoBack.mockReturnValue(true);
    gifts.createGift.mockReturnValue(new Promise(() => {}));
    await mount();

    await type("Название", "Наушники");
    await press("Добавить желание");
    await press("Отмена");

    expect(text()).not.toContain("Сохранить изменения?");
    expect(navigation.back).not.toHaveBeenCalled();
    expect(navigation.dismissTo).not.toHaveBeenCalled();
  });

  it("сохранение уводит к списку с toast и без вопроса", async () => {
    signedIn();
    navigation.canGoBack.mockReturnValue(true);
    gifts.createGift.mockResolvedValue({ ok: true, gift: created });
    await mount();

    await type("Название", "Наушники");
    await press("Добавить желание");

    expect(text()).not.toContain("Сохранить изменения?");
    expect(navigation.dismissTo).toHaveBeenCalledWith({
      pathname: "/u/[nick]",
      params: { nick: "anya", toast: "gift_created" },
    });
    // The saved draft leaves without a question, whatever the guard last saw.
    expect(guard.dispatched()).toEqual([
      { type: "POP_TO", payload: { pathname: "/u/[nick]", params: { nick: "anya", toast: "gift_created" } } },
    ]);
    expect(navigation.back).not.toHaveBeenCalled();
  });

  it("истёкшая сессия уводит на вход, не спрашивая о черновике", async () => {
    signedIn();
    navigation.canGoBack.mockReturnValue(true);
    gifts.createGift.mockResolvedValue({ ok: false, code: "UNAUTHENTICATED", message: "" });
    await mount();

    await type("Название", "Наушники");
    await press("Добавить желание");

    expect(navigation.replace).toHaveBeenCalledWith({
      pathname: "/login",
      params: { next: "/gifts/new", reason: "session_expired" },
    });
    // The hand-over is our own exit: it goes through, it does not ask.
    expect(text()).not.toContain("Сохранить изменения?");
  });

  it("истёкшая сессия без связи: вход не открылся, черновик снова под защитой", async () => {
    signOutFails();
    gifts.createGift.mockResolvedValue({ ok: false, code: "UNAUTHENTICATED", message: "" });
    await mount();

    await type("Название", "Наушники");
    await press("Добавить желание");

    expect(text()).toContain("Нет соединения. Попробуйте ещё раз.");
    expect(navigation.replace).not.toHaveBeenCalled();
    // The hand-over never happened, so the form must ask about the draft again.
    expect(guard.enabled()).toBe(true);
    await systemBack();
    expect(text()).toContain("Сохранить изменения?");
    expect(guard.dispatched()).toEqual([]);
  });
});

describe("новое желание: системное «назад»", () => {
  it("чистая форма: возврат не перехватывается", async () => {
    signedIn();
    await mount();

    expect(guard.enabled()).toBe(false);
  });

  it("после правки возврат спрашивает и не уводит", async () => {
    signedIn();
    await mount();

    await type("Название", "Наушники");
    expect(guard.enabled()).toBe(true);

    await systemBack();

    expect(text()).toContain("Сохранить изменения?");
    expect(field("Название").value).toBe("Наушники");
    expect(guard.dispatched()).toEqual([]);
    expect(navigation.back).not.toHaveBeenCalled();
    expect(navigation.dismissTo).not.toHaveBeenCalled();
  });

  it("«Не сохранять» повторяет ровно тот переход, что просил навигатор", async () => {
    signedIn();
    await mount();

    await type("Название", "Наушники");
    await systemBack();
    await pressInDialog("Не сохранять");

    expect(guard.dispatched()).toEqual([goBack]);
    // The action is the way out: the screen does not pick another one.
    expect(navigation.back).not.toHaveBeenCalled();
    expect(navigation.dismissTo).not.toHaveBeenCalled();
    expect(gifts.createGift).not.toHaveBeenCalled();
    expect(text()).not.toContain("Сохранить изменения?");
  });

  it("крестик «Закрыть» не повторяет переход и оставляет введённое", async () => {
    signedIn();
    await mount();

    await type("Название", "Наушники");
    await systemBack();
    await pressInDialogLabeled("Закрыть");

    expect(text()).not.toContain("Сохранить изменения?");
    expect(field("Название").value).toBe("Наушники");
    expect(guard.dispatched()).toEqual([]);
    expect(navigation.back).not.toHaveBeenCalled();
  });

  it("Esc возвращает к форме, не повторяя переход", async () => {
    signedIn();
    await mount();

    await type("Название", "Наушники");
    await systemBack();
    await escapeDialog();

    expect(text()).not.toContain("Сохранить изменения?");
    expect(field("Название").value).toBe("Наушники");
    expect(guard.dispatched()).toEqual([]);
    expect(navigation.back).not.toHaveBeenCalled();
  });

  it("«Сохранить» сохраняет, уводит к списку с toast и не повторяет заблокированный переход", async () => {
    signedIn();
    gifts.createGift.mockResolvedValue({ ok: true, gift: created });
    await mount();

    await type("Название", "Наушники");
    await systemBack();
    await pressInDialog("Сохранить");

    expect(gifts.createGift).toHaveBeenCalledTimes(1);
    expect(gifts.createGift).toHaveBeenCalledWith({
      title: "Наушники",
      description: null,
      linkUrl: null,
      priceAmount: null,
      priceCurrency: null,
      visibility: "PUBLIC",
      quantity: "SINGLE",
      expiresOn: null,
    });
    expect(navigation.dismissTo).toHaveBeenCalledWith({
      pathname: "/u/[nick]",
      params: { nick: "anya", toast: "gift_created" },
    });
    // The save has its own way out; the blocked back action is dropped.
    expect(guard.dispatched()).toEqual([
      { type: "POP_TO", payload: { pathname: "/u/[nick]", params: { nick: "anya", toast: "gift_created" } } },
    ]);
    expect(navigation.back).not.toHaveBeenCalled();
    expect(text()).not.toContain("Сохранить изменения?");
  });

  it("«Сохранить» с ошибкой проверки закрывает диалог и оставляет форму с ошибкой", async () => {
    signedIn();
    await mount();

    // The description makes the draft dirty while the title stays empty.
    await type("Описание (необязательно)", "Подарок");
    await press("Отмена");
    await pressInDialog("Сохранить");

    expect(text()).not.toContain("Сохранить изменения?");
    expect(fieldText("Название")).toContain("Напишите, что вы хотите.");
    expect(field("Описание (необязательно)").value).toBe("Подарок");
    expect(gifts.createGift).not.toHaveBeenCalled();
    expect(navigation.dismissTo).not.toHaveBeenCalled();
  });

  it("«Сохранить» с ошибкой сервера закрывает диалог и оставляет форму открытой", async () => {
    signedIn();
    gifts.createGift.mockResolvedValue({ ok: false, network: true });
    await mount();

    await type("Название", "Наушники");
    await systemBack();
    await pressInDialog("Сохранить");

    expect(text()).not.toContain("Сохранить изменения?");
    expect(text()).toContain("Нет соединения. Попробуйте ещё раз.");
    expect(field("Название").value).toBe("Наушники");
    expect(button("Добавить желание")).toBeDefined();
    expect(guard.dispatched()).toEqual([]);
    expect(navigation.dismissTo).not.toHaveBeenCalled();
  });

  it("пока сохранение идёт, возврат не перехватывается", async () => {
    signedIn();
    gifts.createGift.mockReturnValue(new Promise(() => {}));
    await mount();

    await type("Название", "Наушники");
    await press("Добавить желание");

    expect(guard.enabled()).toBe(false);
  });
});

/**
 * Story 2.2 on the web (`EXPERIENCE.md` → Esc / scrim / системное «назад»):
 * `usePreventRemove` never sees the browser's Back, because the URL changes
 * before the navigator is told, so the guard keeps the page on the form itself.
 * These tests drive `window.history` as the browser does and check what the user
 * ends up with: the question, the draft, the address bar.
 */
describe("новое желание: кнопка «назад» браузера", () => {
  it("после правки возврат браузера спрашивает и остаётся на форме", async () => {
    signedIn();
    listThenForm();
    await mount();
    await type("Название", "Наушники");

    await browserBack();

    expect(text()).toContain("Сохранить изменения?");
    expect(field("Название").value).toBe("Наушники");
    // The address bar still shows the form: the draft is not thrown away.
    expect(window.location.pathname).toBe("/gifts/new");
    expect(navigation.back).not.toHaveBeenCalled();
    expect(navigation.dismissTo).not.toHaveBeenCalled();
  });

  it("«Не сохранять» после возврата браузера уводит на предыдущую страницу", async () => {
    signedIn();
    listThenForm();
    await mount();
    await type("Название", "Наушники");
    await browserBack();

    await pressInDialog("Не сохранять");

    expect(window.location.pathname).toBe("/");
    expect(text()).not.toContain("Сохранить изменения?");
    // The way out is the browser's own Back replayed, not a second navigation.
    expect(guard.dispatched()).toEqual([]);
    expect(gifts.createGift).not.toHaveBeenCalled();
  });

  it("крестик оставляет форму с черновиком, второй возврат снова спрашивает", async () => {    signedIn();
    listThenForm();
    await mount();
    await type("Название", "Наушники");
    await browserBack();

    await pressInDialogLabeled("Закрыть");

    expect(text()).not.toContain("Сохранить изменения?");
    expect(field("Название").value).toBe("Наушники");
    expect(window.location.pathname).toBe("/gifts/new");

    await browserBack();

    // The entry the guard keeps on the page is still there for the next Back.
    expect(text()).toContain("Сохранить изменения?");
    expect(field("Название").value).toBe("Наушники");
    expect(window.location.pathname).toBe("/gifts/new");
  });

  it("«Сохранить» после возврата браузера сохраняет и не повторяет возврат", async () => {
    signedIn();
    listThenForm();
    gifts.createGift.mockResolvedValue({ ok: true, gift: created });
    await mount();
    await type("Название", "Наушники");
    await browserBack();

    await pressInDialog("Сохранить");

    expect(gifts.createGift).toHaveBeenCalledTimes(1);
    expect(navigation.dismissTo).toHaveBeenCalledWith({
      pathname: "/u/[nick]",
      params: { nick: "anya", toast: "gift_created" },
    });
    // The blocked Back is dropped: the save's own way out is the only navigation.
    expect(guard.dispatched()).toEqual([
      { type: "POP_TO", payload: { pathname: "/u/[nick]", params: { nick: "anya", toast: "gift_created" } } },
    ]);
    expect(text()).not.toContain("Сохранить изменения?");
  });

  it("«Не сохранять» после закрытого «Отменой» вопроса уводит без повторного вопроса", async () => {
    signedIn();
    listThenForm();
    await mount();
    await type("Название", "Наушники");

    // «Отмена» asks, the cross closes the step and keeps the draft.
    await press("Отмена");
    await pressInDialogLabeled("Закрыть");
    expect(text()).not.toContain("Сохранить изменения?");

    // The system back asks again — correctly — and the answer must leave for the
    // list even though the step had already been opened and closed once.
    await browserBack();
    expect(text()).toContain("Сохранить изменения?");

    await pressInDialog("Не сохранять");
    expect(window.location.pathname).toBe("/");
    expect(window.history.state).toMatchObject({ id: "list" });

    // The list's own screen replaces the form: that removal is the accepted way
    // out and must not be stopped by the guard of the screen that is leaving.
    await routerRestoresPreviousPage();

    expect(text(), "вопрос не задан повторно").not.toContain("Сохранить изменения?");
    expect(window.location.pathname).toBe("/");
    expect(field("Название").value).toBe("Наушники");
    expect(gifts.createGift).not.toHaveBeenCalled();
  });

  it("чистая форма: возврат браузера уходит на список без вопроса", async () => {
    signedIn();
    listThenForm();
    const entries = window.history.length;
    await mount();

    // Nothing to protect: the guard added no entry of its own.
    expect(window.history.length).toBe(entries);

    await browserBack();

    expect(text()).not.toContain("Сохранить изменения?");
    expect(window.location.pathname).toBe("/");
  });
});

/**
 * `DESIGN.md` → Мышь и клавиатура: the step takes focus on its title when it
 * opens and gives it back to «Отмена» when it closes (`EXPERIENCE.md` → Esc /
 * scrim / системное «назад»).
 */
describe("новое желание: фокус в вопросе о черновике", () => {
  // The layer moves DOM focus on the web; on a phone `Modal` owns it.
  beforeEach(() => {
    platform.os = "web";
  });

  it("открытие уводит фокус в диалог, крестик возвращает его на «Отмена»", async () => {
    signedIn();
    navigation.canGoBack.mockReturnValue(true);
    await mount();

    await type("Название", "Наушники");
    const cancel = button("Отмена");
    // A mouse press focuses the control before it opens the step.
    await act(async () => cancel?.focus());
    await press("Отмена");

    const dialog = dialogElement();
    expect(dialog).not.toBeNull();
    expect(dialog?.contains(document.activeElement)).toBe(true);

    await pressInDialogLabeled("Закрыть");
    // Фокус возвращается после exit-fade диалога (160 мс).
    await settle(300);

    expect(document.activeElement).toBe(cancel);
    expect(field("Название").value).toBe("Наушники");
  });

  it("двойной тап «Сохранить» в диалоге шлёт один createGift", async () => {
    signedIn();
    gifts.createGift.mockResolvedValue({ ok: true, gift: created });
    await mount();

    await type("Название", "Наушники");
    await systemBack();

    const confirm = dialogButton("Сохранить");
    expect(confirm).toBeDefined();
    // Both taps land before the dialog can leave the screen.
    await act(async () => {
      confirm?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      confirm?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(gifts.createGift).toHaveBeenCalledTimes(1);
  });
});

/** The one `GLColumn` of the page: the column whose padding is the page gutter. */
function column(): HTMLElement {
  const node = container.querySelector<HTMLElement>('[name="GLColumn"]');
  expect(node, "колонка страницы").not.toBeNull();
  return node as HTMLElement;
}

/**
 * Mounts the create screen only once the session is ready. The shared loading
 * skeleton is a screen of its own (W12.15) and still reads the window width, so it
 * must be out of the tree when the width counter is read.
 */
async function mountReady() {
  function SignedIn() {
    const auth = useAuth();
    return auth.state.status === "ready" ? <NewGiftScreen /> : null;
  }
  await act(async () => {
    root.render(
      <AuthProvider>
        <SignedIn />
      </AuthProvider>,
    );
  });
}

describe("W12.17: новое желание на медиа-пропсах", () => {
  it("ширина окна из JS не читается", async () => {
    signedIn();
    await mountReady();

    expect(container.querySelector('[data-testid="session-loading"]')).toBeNull();
    expect(dimensions.calls).toBe(0);
  });

  it("счётчик видит экран, который ширину читает (контроль)", async () => {
    // A probe through the same import the screen used to call: a zero above means
    // the mock is in place, not that the spy is broken.
    const { useWindowDimensions } = await import("react-native");
    function Probe() {
      useWindowDimensions();
      return null;
    }
    await act(async () => root.render(<Probe />));

    expect(dimensions.calls).toBeGreaterThan(0);
  });

  it.each([360, 600, 1024, 1280])("ширина %ipx: отступ как у pageGutter", async (width) => {
    signedIn();
    await mountReady();

    expect(paintedSpace(column(), "padding-inline", width)).toBe(pageGutter(width));
  });

  it("граница одна и та же: 16 до bp-medium, 24 от bp-medium", async () => {
    signedIn();
    await mountReady();
    const element = column();

    expect(paintedSpace(element, "padding-inline", 360)).toBe(spacing["page-gutter"]);
    expect(paintedSpace(element, "padding-inline", breakpoints.medium - 1)).toBe(
      spacing["page-gutter"],
    );
    expect(paintedSpace(element, "padding-inline", breakpoints.medium)).toBe(
      spacing["page-gutter-lg"],
    );
    expect(paintedSpace(element, "padding-inline", 1280)).toBe(spacing["page-gutter-lg"]);
  });

  it("меняется только на одной медиа-точке, без лишних правил", async () => {
    signedIn();
    await mountReady();
    const gutterRules = declarationsFor(column(), "padding-inline");

    expect(gutterRules).toHaveLength(2);
    const conditions = gutterRules.map((rule) => rule.minWidth);
    expect(conditions).toContain(null);
    expect(conditions).toContain(breakpoints.medium);
  });

  it("экран создания отрисован: заголовок, поля формы и кнопка на месте", async () => {
    signedIn();
    await mountReady();

    expect(container.querySelector('[data-testid="gift-new-page"]')).not.toBeNull();
    const heading = container.querySelector("[role='heading']");
    expect(heading?.getAttribute("aria-level")).toBe("1");
    expect(heading?.textContent).toBe("Новое желание");
    expect(field("Название")).toBeDefined();
    expect(button("Добавить желание")).toBeDefined();
    expect(button("Отмена")).toBeDefined();
    expect(container.querySelector('[data-testid="page-footer"]')).not.toBeNull();
  });

  it("отступы контента — токены $2/$section-gap с прежними px", async () => {
    signedIn();
    await mountReady();
    const body = findByPaint(container, "padding-top", "2");

    expect(body, "контент формы").toBeDefined();
    expect(paintedValue(body as Element, "padding-top", 360)).toBe("var(--t-space-2)");
    expect(paintedSpace(body as Element, "padding-top", 360)).toBe(spacing["grid-gap"] / 2);
    expect(paintedSpace(body as Element, "padding-bottom", 360)).toBe(spacing["section-gap"]);
  });
});
