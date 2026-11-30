// @vitest-environment happy-dom
import type { Me, MyProfile } from "@gift-list/contracts";
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "@/session/auth-context";
import { controls, dialogElement, settle } from "@/test/dom";
import SettingsPersonalScreen from "../../app/(app)/settings/personal";

/**
 * «Личные данные» `/settings/personal` (CLE-152/П4.5, D-72): the identity block
 * and «О себе» of the old `/profile`, at their own address, with the destructive
 * «Удалить аккаунт» at the bottom. The rules of every field are tested with the
 * shared blocks (`personal-data-fields.test.tsx`); this file checks the page, the
 * session gate, the email-link outcome and the deletion.
 */
const api = vi.hoisted(() => ({ apiRequest: vi.fn() }));
const account = vi.hoisted(() => ({
  getMyProfile: vi.fn(),
  updateMyProfile: vi.fn(),
  updateName: vi.fn(),
  updateNick: vi.fn(),
  requestEmailChange: vi.fn(),
  cancelEmailChange: vi.fn(),
  deleteAccount: vi.fn(),
}));
const store = vi.hoisted(() => ({ clearSessionToken: vi.fn() }));
const navigation = vi.hoisted(() => ({
  replace: vi.fn(),
  back: vi.fn(),
  canGoBack: vi.fn(),
  navigate: vi.fn(),
  push: vi.fn(),
  setParams: vi.fn(),
}));
const route = vi.hoisted(() => ({ params: {} as Record<string, string> }));
const deviceZone = vi.hoisted(() => ({ deviceTimeZone: vi.fn(() => "Europe/Minsk") }));

vi.mock("@/api/client", () => api);
vi.mock("@/api/me", () => account);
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
  useLocalSearchParams: () => route.params,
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

const profile: MyProfile = {
  ...user,
  birthDay: 12,
  birthMonth: 3,
  birthYear: null,
  gender: "FEMALE",
  country: "BY",
  about: null,
  profileVisibility: "FRIENDS",
  profileVisibleToFriends: true,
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

function signedIn(account1: Me = user) {
  api.apiRequest.mockImplementation((path: string) =>
    Promise.resolve(
      path === "/api/v1/me" ? { ok: true, data: account1 } : { ok: true, data: { signedOut: true } },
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

function pageButton(label: string): HTMLElement | undefined {
  return controls(document).find((node) => (node.textContent ?? "").trim() === label);
}

async function pressPage(label: string) {
  const target = pageButton(label);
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
        <SettingsPersonalScreen />
      </AuthProvider>,
    );
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  delete probe.auth;
  route.params = {};
  navigation.canGoBack.mockReturnValue(false);
  account.getMyProfile.mockResolvedValue({ ok: true, data: profile });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

describe("личные данные: гейт сессии", () => {
  it("пока сессия неизвестна, показывает общий экран загрузки", async () => {
    api.apiRequest.mockReturnValue(new Promise(() => {}));
    await mount();

    expect(navigation.replace).not.toHaveBeenCalled();
    expect(container.querySelector('[data-testid="session-loading"]')).not.toBeNull();
  });

  it("аноним уходит на вход с возвратом на эту страницу", async () => {
    api.apiRequest.mockResolvedValue({ ok: false, code: "UNAUTHENTICATED", message: "" });
    await mount();

    expect(navigation.replace).toHaveBeenCalledWith({
      pathname: "/login",
      params: { next: "/settings/personal" },
    });
  });

  it("обрыв сети при проверке сессии: экран ошибки с «Повторить»", async () => {
    api.apiRequest.mockResolvedValue({ ok: false, network: true });
    await mount();

    expect(container.querySelector('[data-testid="session-error"]')).not.toBeNull();

    signedIn();
    await press("Повторить");
    expect(container.querySelector('[data-testid="settings-personal-page"]')).not.toBeNull();
  });
});

describe("личные данные: страница (D-72)", () => {
  it("заголовок, аватар, имя, ник, email и «О себе» на месте", async () => {
    signedIn();
    await mount();
    await settle(10);

    const heading = container.querySelector("[role='heading']");
    expect(heading?.getAttribute("aria-level")).toBe("1");
    expect(heading?.textContent).toBe("Личные данные");
    expect(container.querySelector('[data-testid="profile-avatar"]')?.textContent).toBe("А");
    expect(container.querySelector('[data-testid="profile-name"]')?.textContent).toBe("Аня");
    expect(container.querySelector('[data-testid="profile-email"]')?.textContent).toBe("a@b.test");
    expect(text()).toContain("@anya");
    expect(text()).toContain("О себе");
    expect(container.querySelector('[data-testid="profile-birthday"]')).not.toBeNull();
  });

  it("формы раздела получают приглушённый звёздный фон", async () => {
    signedIn();
    await mount();
    await settle(10);

    const field = container.querySelector<HTMLElement>("[data-testid='starfield-background']");
    expect(field?.getAttribute("data-intensity")).toBe("subtle");
  });

  it("дат, профильного меню и подборок здесь нет", async () => {
    signedIn();
    await mount();
    await settle(10);

    expect(text()).not.toContain("Мои даты");
    expect(text()).not.toContain("Подборки");
    expect(text()).not.toContain("Мой профиль");
    expect(container.querySelector('[data-testid="profile-menu"]')).toBeNull();
  });

  it("при чтении «О себе» показывается загрузка, потом поля", async () => {
    signedIn();
    account.getMyProfile.mockReturnValue(new Promise(() => {}));
    await mount();

    expect(text()).toContain("Загружаем данные профиля");
    expect(container.querySelector('[data-testid="profile-birthday"]')).toBeNull();
  });
});

describe("личные данные: смена email (FR-56)", () => {
  it("?emailChanged=1 показывает результат, перечитывает сессию и чистит запрос", async () => {
    signedIn();
    route.params = { emailChanged: "1" };
    await mount();
    await settle(10);

    expect(text()).toContain("Адрес изменён.");
    expect(navigation.setParams).toHaveBeenCalledWith({
      emailChanged: undefined,
      error: undefined,
    });
    // The session is read again, so the row shows the committed address.
    expect(
      api.apiRequest.mock.calls.filter(([path]) => path === "/api/v1/me"),
    ).toHaveLength(2);
  });

  it("просроченная ссылка говорит, что делать, и не притворяется успехом", async () => {
    signedIn();
    route.params = { emailChanged: "1", error: "TOKEN_EXPIRED" };
    await mount();
    await settle(10);

    expect(text()).not.toContain("Адрес изменён.");
    expect(text()).toContain("Ссылка устарела");
  });
});

describe("личные данные: удалить аккаунт (Story 6.3, D-72)", () => {
  it("destructive «Удалить аккаунт» внизу страницы", async () => {
    signedIn();
    await mount();

    const node = container.querySelector<HTMLElement>('[data-testid="settings-delete-account"]');
    expect(node).not.toBeNull();
    expect(node?.textContent).toBe("Удалить аккаунт");
  });

  it("спрашивает подтверждение с именем и предупреждает о потере", async () => {
    signedIn();
    await mount();

    await press("Удалить аккаунт");
    await settle();

    const dialog = dialogElement();
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent).toContain("Удалить аккаунт «Аня»?");
    expect(dialog?.textContent).toContain(
      "Вишлист, желания, друзья, брони и подписки удалятся навсегда. Отменить это нельзя.",
    );
    expect(pageButton("Отмена")).toBeDefined();
    expect(pageButton("Удалить")).toBeDefined();
    expect(account.deleteAccount).not.toHaveBeenCalled();
  });

  it("«Отмена» закрывает подтверждение и ничего не удаляет", async () => {
    signedIn();
    await mount();

    await press("Удалить аккаунт");
    await settle();
    await pressPage("Отмена");
    await settle(300);

    expect(account.deleteAccount).not.toHaveBeenCalled();
    expect(dialogElement()).toBeNull();
    expect(probe.auth?.state).toEqual({ status: "ready", user });
  });

  it("успех: один запрос, локальная сессия погашена, вход с тостом «Аккаунт удалён»", async () => {
    signedIn();
    account.deleteAccount.mockResolvedValue({ ok: true });
    await mount();

    await press("Удалить аккаунт");
    await settle();
    await pressPage("Удалить");
    await settle();

    expect(account.deleteAccount).toHaveBeenCalledTimes(1);
    expect(store.clearSessionToken).toHaveBeenCalled();
    expect(probe.auth?.state).toEqual({ status: "anonymous" });
    expect(navigation.replace).toHaveBeenCalledWith({
      pathname: "/login",
      params: { reason: "account_deleted" },
    });
  });

  it("во время запроса «Удалить» занята и второй тап не шлёт второй запрос", async () => {
    signedIn();
    account.deleteAccount.mockReturnValue(new Promise(() => {}));
    await mount();

    await press("Удалить аккаунт");
    await settle();
    await pressPage("Удалить");

    expect(account.deleteAccount).toHaveBeenCalledTimes(1);
    expect(dialogElement()?.textContent).toContain("Удаляем…");
    expect(pageButton("Удаляем…")?.getAttribute("aria-disabled")).toBe("true");

    await pressPage("Удаляем…");
    expect(account.deleteAccount).toHaveBeenCalledTimes(1);
  });

  it("сеть: тост, аккаунт и сессия на месте — можно повторить", async () => {
    signedIn();
    account.deleteAccount.mockResolvedValue({ ok: false, network: true });
    await mount();

    await press("Удалить аккаунт");
    await settle();
    await pressPage("Удалить");
    await settle();

    expect(text()).toContain("Нет соединения. Попробуйте ещё раз.");
    expect(probe.auth?.state).toEqual({ status: "ready", user });
    expect(store.clearSessionToken).not.toHaveBeenCalled();
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("409 (удаление идёт) — понятный тост ошибки, ничего не потеряно", async () => {
    signedIn();
    account.deleteAccount.mockResolvedValue({
      ok: false,
      code: "CONFLICT",
      message: "Account deletion is in progress, retry",
    });
    await mount();

    await press("Удалить аккаунт");
    await settle();
    await pressPage("Удалить");
    await settle();

    expect(text()).toContain("Не получилось удалить аккаунт. Попробуйте ещё раз.");
    expect(probe.auth?.state).toEqual({ status: "ready", user });
    expect(store.clearSessionToken).not.toHaveBeenCalled();
  });

  it("401 при удалении: сессия закончилась, вход с возвратом на эту страницу", async () => {
    signedIn();
    account.deleteAccount.mockResolvedValue({
      ok: false,
      code: "UNAUTHENTICATED",
      message: "Authentication required",
    });
    await mount();

    await press("Удалить аккаунт");
    await settle();
    await pressPage("Удалить");
    await settle();

    expect(store.clearSessionToken).toHaveBeenCalled();
    expect(navigation.replace).toHaveBeenCalledWith({
      pathname: "/login",
      params: { next: "/settings/personal", reason: "session_expired" },
    });
  });
});

describe("личные данные: назад", () => {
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
