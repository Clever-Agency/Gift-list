// @vitest-environment happy-dom
import type { Me, PersonalDate } from "@gift-list/contracts";
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "@/session/auth-context";
import { controls, settle } from "@/test/dom";
import SettingsDatesScreen from "../../app/(app)/settings/dates";

/**
 * «Мои даты» `/settings/dates` (CLE-152/П4.5, D-72, Story 7.5): the personal
 * dates moved out of the profile into their own settings page. The date rules
 * themselves live in `my-dates` tests; this file checks the page frame, the
 * address and the session gate.
 */
const api = vi.hoisted(() => ({ apiRequest: vi.fn() }));
const datesApi = vi.hoisted(() => ({
  listMyDates: vi.fn(),
  createMyDate: vi.fn(),
  updateMyDate: vi.fn(),
  deleteMyDate: vi.fn(),
}));
const store = vi.hoisted(() => ({ clearSessionToken: vi.fn() }));
const navigation = vi.hoisted(() => ({
  replace: vi.fn(),
  back: vi.fn(),
  canGoBack: vi.fn(),
  navigate: vi.fn(),
}));
const deviceZone = vi.hoisted(() => ({ deviceTimeZone: vi.fn(() => "Europe/Minsk") }));

vi.mock("@/api/client", () => api);
vi.mock("@/api/personal-dates", () => datesApi);
vi.mock("@/platform/session-token", () => store);
vi.mock("@/session/device-time-zone", () => deviceZone);
// The delete confirmation draws its close cross with `expo-symbols`, which loads
// a symbol font at runtime; the icon is decorative here.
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

/** Story 7.5: one stored date with its two visibility switches. */
const date: PersonalDate = {
  id: "d1",
  kind: "CUSTOM",
  title: "Годовщина свадьбы",
  day: 14,
  month: 3,
  year: null,
  visibility: "FRIENDS",
  yearVisibility: "ONLY_ME",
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

async function press(label: string) {
  const target = controls(container).find((node) => (node.textContent ?? "").trim() === label);
  expect(target, `кнопка «${label}»`).toBeDefined();
  await act(async () => {
    target?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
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
        <SettingsDatesScreen />
      </AuthProvider>,
    );
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  delete probe.auth;
  navigation.canGoBack.mockReturnValue(false);
  datesApi.listMyDates.mockResolvedValue({ ok: true, data: [] });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

describe("мои даты: гейт сессии", () => {
  it("пока сессия неизвестна, показывает общий экран загрузки", async () => {
    api.apiRequest.mockReturnValue(new Promise(() => {}));
    await mount();

    expect(container.querySelector('[data-testid="session-loading"]')).not.toBeNull();
  });

  it("аноним уходит на вход с возвратом на эту страницу", async () => {
    api.apiRequest.mockResolvedValue({ ok: false, code: "UNAUTHENTICATED", message: "" });
    await mount();

    expect(navigation.replace).toHaveBeenCalledWith({
      pathname: "/login",
      params: { next: "/settings/dates" },
    });
  });
});

describe("мои даты: страница (D-72)", () => {
  it("заголовок один, блок дат — без второго «Мои даты»", async () => {
    signedIn();
    await mount();
    await settle(10);

    const headings = Array.from(container.querySelectorAll("[role='heading']")).filter(
      (node) => node.getAttribute("aria-level") === "1",
    );
    expect(headings).toHaveLength(1);
    expect(headings[0]?.textContent).toBe("Мои даты");
    expect(text()).not.toContain("Личные данные");
    expect(container.querySelector('[data-testid="profile-dates"]')).not.toBeNull();
  });

  it("пустой список читает сервер и показывает свой текст", async () => {
    signedIn();
    await mount();
    await settle(10);

    expect(datesApi.listMyDates).toHaveBeenCalledTimes(1);
    expect(text()).toContain("Пока нет дат.");
  });

  it("сохранённая дата показывается в списке", async () => {
    signedIn();
    datesApi.listMyDates.mockResolvedValue({ ok: true, data: [date] });
    await mount();
    await settle(10);

    expect(container.querySelector('[data-testid="profile-date-d1"]')?.textContent).toContain(
      "Годовщина свадьбы",
    );
  });

  it("с историей возвращает назад, без истории — в хаб настроек", async () => {
    signedIn();
    navigation.canGoBack.mockReturnValue(true);
    await mount();

    await press("Назад");
    expect(navigation.back).toHaveBeenCalledTimes(1);

    navigation.canGoBack.mockReturnValue(false);
    await press("Назад");
    expect(navigation.replace).toHaveBeenCalledWith("/settings");
  });
});
