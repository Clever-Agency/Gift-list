// @vitest-environment happy-dom
import { authorMailto, type Me } from "@gift-list/contracts";
import { breakpoints, spacing } from "@gift-list/ui";
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "@/session/auth-context";
import { controls, settle } from "@/test/dom";
import { declarationsFor, findByPaint, paintedSpace, paintedValue } from "@/test/tamagui-css";
import { pageGutter } from "@/ui/card-grid";
import SettingsScreen from "../../app/(app)/settings";

/**
 * «Настройки» — хаб из пяти пунктов (CLE-152/П4.5, D-72). The page owns no
 * data and no form any more: three links to `/settings/*`, the support `mailto:`
 * and the destructive sign-out. The application switches and the account
 * deletion are tested on their own pages.
 *
 * W12.16: the page lays itself out with the Tamagui media clause
 * `$page-gutter medium:$page-gutter-lg` instead of `useWindowDimensions` +
 * `pageGutter(width)`. Widths are checked against the CSS Tamagui actually
 * generated (see `@/test/tamagui-css`), not against a browser layout.
 */

/** The counter proves the screen never asks React Native for the window width. */
const dimensions = vi.hoisted(() => ({ calls: 0 }));

const api = vi.hoisted(() => ({ apiRequest: vi.fn() }));
const store = vi.hoisted(() => ({ clearSessionToken: vi.fn() }));
const linking = vi.hoisted(() => ({ openURL: vi.fn(() => Promise.resolve()) }));
const version = vi.hoisted(() => ({ currentAppVersion: vi.fn((): string | null => "0.1.0") }));
const navigation = vi.hoisted(() => ({
  replace: vi.fn(),
  back: vi.fn(),
  canGoBack: vi.fn(),
  navigate: vi.fn(),
  push: vi.fn(),
}));
const deviceZone = vi.hoisted(() => ({ deviceTimeZone: vi.fn(() => "Europe/Minsk") }));

vi.mock("@/api/client", () => api);
vi.mock("@/platform/session-token", () => store);
vi.mock("@/session/device-time-zone", () => deviceZone);
vi.mock("expo-linking", () => linking);
vi.mock("@/app-version/current-version", () => version);
vi.mock("react-native", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-native")>();
  function useWindowDimensions() {
    dimensions.calls += 1;
    return actual.useWindowDimensions();
  }
  return { ...actual, useWindowDimensions };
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

type Auth = ReturnType<typeof useAuth>;
const probe: { auth?: Auth } = {};

function Probe({ onAuth }: { onAuth: (value: Auth) => void }) {
  const value = useAuth();
  useEffect(() => {
    onAuth(value);
  });
  return null;
}

let root: Root;
let container: HTMLElement;

/** `/api/v1/me` answers with the session. */
function signedIn(account: Me = user) {
  api.apiRequest.mockImplementation((path: string) =>
    Promise.resolve(
      path === "/api/v1/me" ? { ok: true, data: account } : { ok: true, data: { signedOut: true } },
    ),
  );
}

function text(): string {
  return container.textContent ?? "";
}

function button(label: string): HTMLElement | undefined {
  return controls(container).find((node) => (node.textContent ?? "").trim() === label);
}

async function press(label: string) {
  const target = button(label);
  expect(target, `кнопка «${label}»`).toBeDefined();
  await act(async () => {
    target?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

function row(key: string): HTMLElement | null {
  return container.querySelector<HTMLElement>(`[data-testid="settings-menu-${key}"]`);
}

/** A row press by its test id: link rows are `role="link"` and not in `controls`. */
async function pressRow(key: string) {
  const target = row(key);
  expect(target, `строка «${key}»`).not.toBeNull();
  await act(async () => {
    target?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

function rowLabels(): string[] {
  return Array.from(container.querySelectorAll<HTMLElement>('[data-testid^="settings-menu-"]'))
    .filter((node) => node.getAttribute("data-testid") !== "settings-menu")
    .map((node) => (node.textContent ?? "").trim());
}

async function mount() {
  await act(async () => {
    root.render(
      <AuthProvider>
        <Probe
          onAuth={(value) => {
            probe.auth = value;
          }}
        />
        <SettingsScreen />
      </AuthProvider>,
    );
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  dimensions.calls = 0;
  delete probe.auth;
  version.currentAppVersion.mockReturnValue("0.1.0");
  linking.openURL.mockResolvedValue(undefined);
  navigation.canGoBack.mockReturnValue(false);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

describe("настройки: гейт сессии", () => {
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

  it("аноним уходит на вход с возвратом в настройки", async () => {
    api.apiRequest.mockResolvedValue({ ok: false, code: "UNAUTHENTICATED", message: "" });
    await mount();

    expect(navigation.replace).toHaveBeenCalledWith({
      pathname: "/login",
      params: { next: "/settings" },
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

    signedIn();
    await press("Повторить");
    expect(api.apiRequest.mock.calls.filter(([path]) => path === "/api/v1/me").length).toBe(2);
    expect(row("personal")).not.toBeNull();
  });
});

describe("настройки: хаб из пяти пунктов (D-72)", () => {
  it("порядок и подписи: личные данные, даты, параметры, поддержка, выход", async () => {
    signedIn();
    await mount();

    expect(rowLabels()).toEqual([
      "Личные данные",
      "Мои даты",
      "Параметры приложения",
      "Написать в техподдержку",
      "Выйти",
    ]);
    expect(container.querySelectorAll("input")).toHaveLength(0);
  });

  it("внутренние пункты — настоящие ссылки со своим адресом", async () => {
    signedIn();
    await mount();

    expect(container.querySelector<HTMLAnchorElement>('a[href="/settings/personal"]')).not.toBeNull();
    expect(container.querySelector<HTMLAnchorElement>('a[href="/settings/dates"]')).not.toBeNull();
    expect(container.querySelector<HTMLAnchorElement>('a[href="/settings/app"]')).not.toBeNull();
    // A plain left click stays in the SPA: the anchor carries the router press.
    await pressRow("dates");
    expect(navigation.navigate).toHaveBeenCalledWith("/settings/dates");
    // The support and sign-out rows are not page addresses.
    expect(row("support")?.tagName).not.toBe("A");
    expect(row("sign-out")?.tagName).not.toBe("A");
  });

  it("шеврон у страниц, у destructive «Выйти» его нет (правило 3)", async () => {
    signedIn();
    await mount();

    expect(row("personal")?.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    expect(row("support")?.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    expect(row("sign-out")?.querySelector("svg")).toBeNull();
    // The dangerous row is last and separated by a line.
    expect(getComputedStyle(row("sign-out") as HTMLElement).borderTopWidth).toBe("1px");
  });

  it("«Написать в техподдержку» открывает mailto с версией приложения в теме", async () => {
    signedIn();
    await mount();

    await pressRow("support");

    expect(linking.openURL).toHaveBeenCalledWith(authorMailto("Обращение из WishMoon 0.1.0"));
  });

  it("без версии сборки тема называет только продукт", async () => {
    signedIn();
    version.currentAppVersion.mockReturnValue(null);
    await mount();

    await pressRow("support");

    expect(linking.openURL).toHaveBeenCalledWith(authorMailto("Обращение из WishMoon"));
  });

  it("отказ почтового клиента не ломает экран", async () => {
    signedIn();
    linking.openURL.mockRejectedValue(new Error("no mail app"));
    await mount();

    await pressRow("support");
    await settle(10);

    expect(row("support")).not.toBeNull();
  });
});

describe("настройки: «Выйти» (Story 6.3, D-72)", () => {
  it("завершает сессию и уводит на вход с возвратом в настройки", async () => {
    signedIn();
    await mount();

    await press("Выйти");

    expect(api.apiRequest).toHaveBeenLastCalledWith("/api/v1/session", { method: "DELETE" });
    expect(store.clearSessionToken).toHaveBeenCalled();
    expect(probe.auth?.state).toEqual({ status: "anonymous" });
    expect(navigation.replace).toHaveBeenCalledWith({
      pathname: "/login",
      params: { next: "/settings" },
    });
  });

  it("во время запроса второй тап не шлёт второй запрос", async () => {
    signedIn();
    api.apiRequest.mockImplementation((path: string, init?: { method?: string }) => {
      if (path === "/api/v1/me") return Promise.resolve({ ok: true, data: user });
      if (init?.method === "DELETE") return new Promise(() => {});
      return Promise.resolve({ ok: true, data: { signedOut: true } });
    });
    await mount();

    await press("Выйти");
    await press("Выйти");

    expect(
      api.apiRequest.mock.calls.filter(
        ([path, init]) => path === "/api/v1/session" && init?.method === "DELETE",
      ),
    ).toHaveLength(1);
    expect(row("sign-out")?.getAttribute("aria-disabled")).toBe("true");
  });

  it("сеть: тост, сессия на месте — можно повторить", async () => {
    signedIn();
    api.apiRequest.mockImplementation((path: string) =>
      path === "/api/v1/me"
        ? Promise.resolve({ ok: true, data: user })
        : Promise.resolve({ ok: false, network: true }),
    );
    await mount();

    await press("Выйти");
    await settle(10);

    expect(text()).toContain("Нет соединения. Попробуйте ещё раз.");
    expect(probe.auth?.state).toEqual({ status: "ready", user });
    expect(navigation.replace).not.toHaveBeenCalled();
  });
});

describe("настройки: назад", () => {
  it("с историей возвращает назад", async () => {
    signedIn();
    navigation.canGoBack.mockReturnValue(true);
    await mount();

    await press("Назад");

    expect(navigation.back).toHaveBeenCalledTimes(1);
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("без истории заменяет экран главной", async () => {
    signedIn();
    navigation.canGoBack.mockReturnValue(false);
    await mount();

    await press("Назад");

    expect(navigation.back).not.toHaveBeenCalled();
    expect(navigation.replace).toHaveBeenCalledWith("/");
  });
});

/** The one `GLColumn` of the page: the column whose padding is the page gutter. */
function column(): HTMLElement {
  const node = container.querySelector<HTMLElement>('[name="GLColumn"]');
  expect(node, "колонка страницы").not.toBeNull();
  return node as HTMLElement;
}

/**
 * Mounts the settings screen only once the session is ready. The shared loading
 * skeleton is a screen of its own (W12.15) and still reads the window width, so it
 * must be out of the tree when the width counter is read.
 */
async function mountReady() {
  function SignedIn() {
    const auth = useAuth();
    return auth.state.status === "ready" ? <SettingsScreen /> : null;
  }
  await act(async () => {
    root.render(
      <AuthProvider>
        <SignedIn />
      </AuthProvider>,
    );
  });
}

describe("W12.16: настройки на медиа-пропсах", () => {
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

  it("экран настроек отрисован: заголовок и меню на месте", async () => {
    signedIn();
    await mountReady();

    expect(container.querySelector('[data-testid="settings-page"]')).not.toBeNull();
    const heading = container.querySelector("[role='heading']");
    expect(heading?.getAttribute("aria-level")).toBe("1");
    expect(heading?.textContent).toBe("Настройки");
    expect(container.querySelector('[data-testid="settings-menu"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="page-footer"]')).not.toBeNull();
  });

  it("отступы контента — токены $2/$section-gap с прежними px", async () => {
    signedIn();
    await mountReady();
    const body = findByPaint(container, "padding-top", "2");

    expect(body, "контент настроек").toBeDefined();
    expect(paintedValue(body as Element, "padding-top", 360)).toBe("var(--t-space-2)");
    expect(paintedSpace(body as Element, "padding-top", 360)).toBe(spacing["grid-gap"] / 2);
    expect(paintedSpace(body as Element, "padding-bottom", 360)).toBe(spacing["section-gap"]);
  });
});
