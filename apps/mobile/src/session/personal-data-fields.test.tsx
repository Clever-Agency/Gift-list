// @vitest-environment happy-dom
import type { Me, MyProfile, PersonalDate } from "@gift-list/contracts";
import { act, cloneElement, useEffect, useState, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MyDatesSection } from "@/profile/my-dates";
import { AboutSection, PersonalDetails, useMyProfileFields } from "@/profile/personal-data";
import { AuthProvider, useAuth } from "@/session/auth-context";
import { controls, dialogElement, settle, typeInto } from "@/test/dom";
import { ToastHost } from "@/ui/toast";

/**
 * «Личные данные» and «Мои даты»: the shared blocks of `/settings/personal` and
 * `/settings/dates` (CLE-129, D-58, D-59; addresses by D-72 and Story 6.9). The
 * old `/profile` tab is a redirect now, so the field rules mount the blocks
 * themselves: name, nick and email each with their own save, «О себе» (birthday,
 * gender, country, «Обо мне» and the three-level «Кто видит мои данные», T8.3)
 * and the personal dates. The page around them — gate, title, `?emailChanged=1`,
 * deletion — is `settings-personal-screen.test.tsx`; the hub is
 * `settings-screen.test.tsx`.
 */
const api = vi.hoisted(() => ({ apiRequest: vi.fn() }));
const account = vi.hoisted(() => ({
  getMyProfile: vi.fn(),
  updateMyProfile: vi.fn(),
  updateName: vi.fn(),
  updateNick: vi.fn(),
  requestEmailChange: vi.fn(),
  cancelEmailChange: vi.fn(),
}));
const store = vi.hoisted(() => ({ clearSessionToken: vi.fn() }));
const datesApi = vi.hoisted(() => ({
  listMyDates: vi.fn(),
  createMyDate: vi.fn(),
  updateMyDate: vi.fn(),
  deleteMyDate: vi.fn(),
}));
const zone = vi.hoisted(() => ({ deviceTimeZone: vi.fn() }));
const navigation = vi.hoisted(() => ({
  replace: vi.fn(),
  push: vi.fn(),
  setParams: vi.fn(),
}));
const route = vi.hoisted(() => ({ params: {} as Record<string, string> }));

vi.mock("@/api/client", () => api);
vi.mock("@/api/me", () => account);
vi.mock("@/api/personal-dates", () => datesApi);
vi.mock("@/platform/session-token", () => store);
vi.mock("@/session/device-time-zone", () => zone);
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
vi.mock("expo-linking", () => ({ openURL: vi.fn(() => Promise.resolve()) }));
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
  const catalogs = { app: read("app"), common: read("common"), web: read("web") };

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
    const base =
      head === "common" ? catalogs.common : head === "web" ? catalogs.web : catalogs.app;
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
    return cloneElement(children, { href });
  },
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

/** «О себе» starts empty: every field is optional (D-64). */
const profile: MyProfile = {
  ...user,
  birthDay: null,
  birthMonth: null,
  birthYear: null,
  gender: null,
  country: null,
  about: null,
  profileVisibility: "FRIENDS",
  profileVisibleToFriends: true,
};

/** Story 7.5: one stored date with its two visibility switches. */
function storedDate(overrides: Partial<PersonalDate> = {}): PersonalDate {
  return {
    id: "d1",
    kind: "CUSTOM",
    title: "Годовщина свадьбы",
    day: 14,
    month: 3,
    year: null,
    visibility: "FRIENDS",
    yearVisibility: "ONLY_ME",
    ...overrides,
  };
}

/** The month names the form builds with `Intl.DateTimeFormat`, read in UTC like the form. */
function monthName(month: number): string {
  return new Intl.DateTimeFormat("ru", { month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(2000, month - 1, 1)),
  );
}

let root: Root;
let container: HTMLElement;

/** `/api/v1/me` answers with the session; every other read is a successful no-op. */
function respond(session: unknown) {
  api.apiRequest.mockImplementation((path: string) =>
    Promise.resolve(
      path === "/api/v1/me" ? session
        : path === "/api/v1/me/phone" ? { ok: true, data: { phoneE164: null } }
        : { ok: true, data: { signedOut: true } },
    ),
  );
}

function text(): string {
  return container.textContent ?? "";
}

function field(label: string): HTMLInputElement {
  const input = Array.from(container.querySelectorAll("input")).find(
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
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

/** React listens to focus through the bubbling `focusout`. */
async function blur(label: string) {
  await act(async () => {
    field(label).dispatchEvent(new Event("focusout", { bubbles: true }));
  });
}

/** «Обо мне» is a `<textarea>`; the shared `field` helper reads inputs only. */
function area(label: string): HTMLTextAreaElement {
  const node = Array.from(container.querySelectorAll("textarea")).find(
    (item) => item.getAttribute("aria-label") === label,
  );
  expect(node, `поле «${label}»`).toBeDefined();
  return node as HTMLTextAreaElement;
}

function areaText(label: string): string {
  return area(label).parentElement?.textContent ?? "";
}

/** The opener of a value picker: its accessible name is «label: current value». */
function pickerButton(name: string): HTMLElement | undefined {
  return controls(document).find((node) =>
    (node.getAttribute("aria-label") ?? "").startsWith(`${name}:`),
  );
}

async function openPicker(name: string): Promise<HTMLElement | null> {
  const opener = pickerButton(name);
  expect(opener, `поле «${name}»`).toBeDefined();
  await act(async () => {
    opener?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await settle(10);
  return dialogElement();
}

async function pickOption(name: string, option: string) {
  const layer = await openPicker(name);
  expect(layer, `слой «${name}»`).not.toBeNull();
  await pressRadio(layer as HTMLElement, option);
}

/** The radio of an open layer by its exact visible text. */
async function pressRadio(layer: HTMLElement, option: string) {
  const radio = Array.from(layer.querySelectorAll<HTMLElement>('[role="radio"]')).find(
    (node) => (node.textContent ?? "").trim() === option,
  );
  expect(radio, `вариант «${option}»`).toBeDefined();
  await act(async () => {
    radio?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await settle(10);
}

/** The birthday pair through `BirthdayPicker`: month chip, day chip, «Готово». */
async function pickBirthday(month: string, day: number) {
  const layer = await openPicker("День рождения");
  expect(layer, "слой «День рождения»").not.toBeNull();
  const open = layer as HTMLElement;
  await pressRadio(open, month);
  await pressRadio(open, String(day));
  const done = controls(open).find((node) => (node.textContent ?? "").trim() === "Готово");
  expect(done, "кнопка «Готово»").toBeDefined();
  await act(async () => {
    done?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await settle(10);
}

/** A radio of the «О себе» form itself, outside an open layer. */
function inlineRadio(label: string): HTMLElement | null {
  return container.querySelector<HTMLElement>(`[role="radio"][aria-label="${label}"]`);
}

async function pressInlineRadio(label: string) {
  const node = inlineRadio(label);
  expect(node, `радио «${label}»`).not.toBeNull();
  await act(async () => {
    node?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await settle(10);
}

function button(label: string): HTMLElement | undefined {
  return controls(container).find((node) => (node.textContent ?? "").includes(label));
}

async function press(label: string) {
  const target = button(label);
  expect(target, `кнопка «${label}»`).toBeDefined();
  await act(async () => {
    target?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await settle(10);
}

/** The two saves share the visible «Сохранить»: the call goes by the accessible name. */
async function pressLabel(label: string) {
  const target = controls(container).find((node) => node.getAttribute("aria-label") === label);
  expect(target, `кнопка «${label}»`).toBeDefined();
  await act(async () => {
    target?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await settle(10);
}

/**
 * The two pages' shared blocks in one tree: the field rules do not depend on the
 * page chrome, and «Мои даты» still needs its CRUD rules after the old profile
 * tab left. `settings-personal-screen.test.tsx` mounts the real page.
 */
let switchAccount: (user: Me) => void;

function PersonalFieldsHarness() {
  const auth = useAuth();
  const [toast, setToast] = useState<{ message: string; tone: "info" | "error" } | null>(null);
  const profileData = useMyProfileFields(expireSession);
  useEffect(function captureSessionSetter() {
    switchAccount = auth.setUser;
  }, [auth.setUser]);

  function showToast(message: string, tone: "info" | "error") {
    setToast({ message, tone });
  }

  function dismissToast() {
    setToast(null);
  }

  async function expireSession() {
    await auth.signOut();
  }

  if (auth.state.status !== "ready") return null;

  return (
    <>
      <PersonalDetails user={auth.state.user} onToast={showToast} onExpired={expireSession} />
      <AboutSection
        status={profileData.status}
        fields={profileData.fields}
        onRetry={profileData.retry}
        onSaved={profileData.accept}
        onToast={showToast}
        onExpired={expireSession}
      />
      <MyDatesSection onToast={showToast} onExpired={expireSession} />
      {toast ? <ToastHost message={toast.message} tone={toast.tone} onDismiss={dismissToast} /> : null}
    </>
  );
}

async function mount() {
  await act(async () => {
    root.render(
      <AuthProvider>
        <PersonalFieldsHarness />
      </AuthProvider>,
    );
  });
  await settle(10);
}

beforeEach(() => {
  vi.clearAllMocks();
  route.params = {};
  window.localStorage.clear();
  zone.deviceTimeZone.mockReturnValue("Europe/Minsk");
  account.getMyProfile.mockResolvedValue({ ok: true, data: profile });
  account.updateMyProfile.mockResolvedValue({ ok: true, data: profile });
  account.requestEmailChange.mockResolvedValue({ ok: true });
  account.cancelEmailChange.mockResolvedValue({ ok: true });
  datesApi.listMyDates.mockResolvedValue({ ok: true, data: [] });
  datesApi.createMyDate.mockResolvedValue({ ok: true, data: storedDate() });
  datesApi.updateMyDate.mockResolvedValue({ ok: true, data: storedDate() });
  datesApi.deleteMyDate.mockResolvedValue({ ok: true });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllEnvs();
});

describe("личные данные: блок", () => {
  it("аватар-инициалы, имя, @ник и email — в одном блоке", async () => {
    respond({ ok: true, data: user });
    await mount();

    const avatar = container.querySelector('[data-testid="profile-avatar"]');
    expect(avatar).not.toBeNull();
    expect(avatar?.textContent).toBe("А");
    // The name is written next to the circle, so the avatar is hidden from the reader.
    expect(avatar?.getAttribute("aria-hidden")).toBe("true");

    expect(container.querySelector('[data-testid="profile-name"]')?.textContent).toBe("Аня");
    expect(text()).toContain("@anya");
    expect(container.querySelector('[data-testid="profile-email"]')?.textContent).toBe(
      "a@b.test",
    );
  });

  it("показывает имя и ник из /me в полях с подписями", async () => {
    respond({ ok: true, data: user });
    await mount();

    expect(field("Имя").value).toBe("Аня");
    expect(field("Ник").value).toBe("anya");
    // Each save has its own accessible name: two visible «Сохранить» never collide.
    expect(
      controls(container).filter((node) => node.getAttribute("aria-label") === "Сохранить имя"),
    ).toHaveLength(1);
    expect(
      controls(container).filter((node) => node.getAttribute("aria-label") === "Сохранить ник"),
    ).toHaveLength(1);
  });
});

describe("профиль: имя", () => {
  it("пустое имя не уходит на сервер, причина под полем", async () => {
    respond({ ok: true, data: user });
    await mount();

    await type("Имя", "   ");
    await pressLabel("Сохранить имя");

    expect(account.updateName).not.toHaveBeenCalled();
    expect(fieldText("Имя")).toContain("Имя не может быть пустым.");
  });

  it("текущее имя: «Это ваше текущее имя.» и запрос не уходит", async () => {
    respond({ ok: true, data: user });
    await mount();

    await pressLabel("Сохранить имя");

    expect(account.updateName).not.toHaveBeenCalled();
    expect(fieldText("Имя")).toContain("Это ваше текущее имя.");
  });

  it("успех: имя, тост и обновлённая шапка", async () => {
    respond({ ok: true, data: user });
    const renamed = { ...user, name: "Анна Ковалёва" };
    account.updateName.mockResolvedValue({ ok: true, data: renamed });
    await mount();

    await type("Имя", "  Анна Ковалёва  ");
    await pressLabel("Сохранить имя");

    // The trimmed value goes out; the server trims again.
    expect(account.updateName).toHaveBeenCalledWith("Анна Ковалёва");
    expect(text()).toContain("Имя изменено.");
    expect(field("Имя").value).toBe("Анна Ковалёва");
    expect(container.querySelector('[data-testid="profile-name"]')?.textContent).toBe(
      "Анна Ковалёва",
    );
    // The avatar initials follow the new name from the context.
    expect(container.querySelector('[data-testid="profile-avatar"]')?.textContent).toBe("АК");
  });

  it("обрыв сети: тост и введённое имя на месте", async () => {
    respond({ ok: true, data: user });
    account.updateName.mockResolvedValue({ ok: false, network: true });
    await mount();

    await type("Имя", "Анна");
    await pressLabel("Сохранить имя");

    expect(text()).toContain("Нет соединения. Попробуйте ещё раз.");
    expect(field("Имя").value).toBe("Анна");
  });

  it("401: сессия закончилась, токен очищен", async () => {
    respond({ ok: true, data: user });
    account.updateName.mockResolvedValue({
      ok: false,
      code: "UNAUTHENTICATED",
      message: "Authentication required",
    });
    await mount();

    await type("Имя", "Анна");
    await pressLabel("Сохранить имя");

    expect(store.clearSessionToken).toHaveBeenCalled();
  });
});

describe("профиль: ник", () => {
  it("показывает текущий ник и превью; длина становится ошибкой после blur", async () => {
    respond({ ok: true, data: user });
    await mount();

    expect(field("Ник").value).toBe("anya");
    expect(fieldText("Ник")).toContain("@anya");

    await type("Ник", "New_Nick");
    expect(fieldText("Ник")).toContain("@new_nick");

    await type("Ник", "ab");
    expect(fieldText("Ник")).not.toContain("не короче");
    await blur("Ник");
    expect(fieldText("Ник")).toContain("Ник должен быть не короче 3 символов");
  });

  it("кириллица и запрещённый символ названы под полем", async () => {
    respond({ ok: true, data: user });
    await mount();

    await type("Ник", "аня");
    expect(fieldText("Ник")).toContain("Ник пишется латиницей — без русских букв");
    expect(fieldText("Ник")).not.toContain("@");

    await type("Ник", "an#a");
    expect(fieldText("Ник")).toContain(
      "Символ «#» нельзя использовать. Подойдут латинские буквы, цифры и _",
    );
  });

  it("ник не по правилам: при сохранении показывает причину и не шлёт запрос", async () => {
    respond({ ok: true, data: user });
    await mount();

    await type("Ник", "ab");
    await pressLabel("Сохранить ник");

    expect(account.updateNick).not.toHaveBeenCalled();
    expect(fieldText("Ник")).toContain("Ник должен быть не короче 3 символов");
  });

  it("текущий ник: «Это ваш текущий ник.» и запрос не уходит", async () => {
    respond({ ok: true, data: user });
    await mount();

    await pressLabel("Сохранить ник");

    expect(account.updateNick).not.toHaveBeenCalled();
    expect(fieldText("Ник")).toContain("Это ваш текущий ник.");
  });

  it("занятый ник: ошибка под полем", async () => {
    respond({ ok: true, data: user });
    account.updateNick.mockResolvedValue({
      ok: false,
      code: "VALIDATION",
      message: "Nick is taken",
      field: "nick",
      reason: "NICK_TAKEN",
    });
    await mount();

    await type("Ник", "newnick");
    await pressLabel("Сохранить ник");

    expect(account.updateNick).toHaveBeenCalledWith("newnick");
    expect(fieldText("Ник")).toContain("Этот ник уже занят.");
  });

  it("413: причина показывается тостом, сырой текст сервера не виден", async () => {
    respond({ ok: true, data: user });
    account.updateNick.mockResolvedValue({
      ok: false,
      code: "VALIDATION",
      message: "Payload too large",
      reason: "PAYLOAD_TOO_LARGE",
    });
    await mount();

    await type("Ник", "newnick");
    await pressLabel("Сохранить ник");

    expect(text()).toContain("Слишком большой запрос. Сократите текст и попробуйте ещё раз.");
    expect(text()).not.toContain("Payload too large");
    expect(field("Ник").value).toBe("newnick");
  });

  it("успех: тост, сохранённый ник и обновлённая шапка", async () => {
    respond({ ok: true, data: user });
    const changed = { ...user, nick: "newnick" };
    account.updateNick.mockResolvedValue({ ok: true, data: changed });
    await mount();

    await type("Ник", "New_Nick");
    await pressLabel("Сохранить ник");

    expect(account.updateNick).toHaveBeenCalledWith("New_Nick");
    expect(text()).toContain("Ник изменён.");
    expect(field("Ник").value).toBe("newnick");
    expect(field("Ник").readOnly).toBe(false);
    // The header reads the nickname from the context, so it changes at once.
    expect(text()).toContain("@newnick");
  });

  it("пока запрос идёт, кнопка недоступна и второй тап не шлёт второй запрос", async () => {
    respond({ ok: true, data: user });
    account.updateNick.mockReturnValue(new Promise(() => {}));
    await mount();

    await type("Ник", "newnick");
    await pressLabel("Сохранить ник");

    const save = controls(container).find(
      (node) => node.getAttribute("aria-label") === "Сохранить ник",
    );
    // Busy keeps the button focusable: `aria-disabled`, not the `disabled` attribute.
    expect((save as HTMLButtonElement | undefined)?.disabled).toBe(false);
    expect(save?.getAttribute("aria-disabled")).toBe("true");
    expect(save?.getAttribute("aria-busy")).toBe("true");
    expect(field("Ник").readOnly).toBe(true);
    expect(account.updateNick).toHaveBeenCalledTimes(1);

    await act(async () => {
      save?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(account.updateNick).toHaveBeenCalledTimes(1);
  });

  it("обрыв сети: сообщение о сети и введённый ник на месте", async () => {
    respond({ ok: true, data: user });
    account.updateNick.mockResolvedValue({ ok: false, network: true });
    await mount();

    await type("Ник", "newnick");
    await pressLabel("Сохранить ник");

    expect(text()).toContain("Нет соединения. Попробуйте ещё раз.");
    expect(field("Ник").value).toBe("newnick");
  });
});

describe("профиль: смена email", () => {
  it("«Изменить» открывает поле нового адреса, текущий адрес остаётся виден", async () => {
    respond({ ok: true, data: user });
    await mount();

    expect(container.querySelector('[data-testid="profile-email"]')?.textContent).toBe("a@b.test");
    await press("Изменить");

    expect(field("Новый email").value).toBe("");
    expect(container.querySelector('[data-testid="profile-email"]')?.textContent).toBe("a@b.test");
    expect(button("Отправить письмо")).toBeDefined();
  });

  it("неверный адрес: причина под полем, запрос не уходит", async () => {
    respond({ ok: true, data: user });
    await mount();

    await press("Изменить");
    await type("Новый email", "anna");
    await press("Отправить письмо");

    expect(account.requestEmailChange).not.toHaveBeenCalled();
    expect(fieldText("Новый email")).toContain("Проверьте введённые данные.");
  });

  it("текущий адрес: «Это ваш текущий email.» и запрос не уходит", async () => {
    respond({ ok: true, data: user });
    await mount();

    await press("Изменить");
    await type("Новый email", "A@B.test");
    await press("Отправить письмо");

    expect(account.requestEmailChange).not.toHaveBeenCalled();
    expect(fieldText("Новый email")).toContain("Это ваш текущий email.");
  });

  it("отправка: trimmed-адрес уходит, ожидание с «Отправить ещё раз» и «Отменить»", async () => {
    respond({ ok: true, data: user });
    await mount();

    await press("Изменить");
    await type("Новый email", "  New@Example.COM ");
    await press("Отправить письмо");

    expect(account.requestEmailChange).toHaveBeenCalledWith("new@example.com");
    expect(text()).toContain(
      "Мы отправили письмо на new@example.com. Перейдите по ссылке, чтобы подтвердить.",
    );
    expect(button("Отправить ещё раз")).toBeDefined();
    expect(button("Отменить")).toBeDefined();
    expect(text()).not.toContain("Новый email");
  });

  it("лимит на повторной отправке: понятный текст в ожидании", async () => {
    respond({ ok: true, data: user });
    account.requestEmailChange
      .mockResolvedValueOnce({ ok: true })
      .mockResolvedValueOnce({
        ok: false,
        code: "RATE_LIMITED",
        message: "Too many email change attempts",
        params: { unit: "minute", count: 15 },
      });
    await mount();

    await press("Изменить");
    await type("Новый email", "new@example.com");
    await press("Отправить письмо");
    await press("Отправить ещё раз");

    // The test translator leaves the ICU select as is; the sentence is the
    // shared `errors.code.RATE_LIMITED`, which the app resolves to minutes.
    expect(text()).toContain("Слишком много попыток. Попробуйте через");
    expect(text()).toContain("Мы отправили письмо на new@example.com.");
    expect(button("Отправить ещё раз")).toBeDefined();
    const alert = Array.from(container.querySelectorAll('[role="alert"]')).find((node) =>
      node.textContent?.includes("Слишком много попыток"),
    );
    expect(alert, "ошибка повторной отправки").toBeDefined();
    expect(alert?.hasAttribute("aria-live")).toBe(false);
  });

  it("«Отправить ещё раз» шлёт тот же адрес и снова ждёт", async () => {
    respond({ ok: true, data: user });
    await mount();

    await press("Изменить");
    await type("Новый email", "new@example.com");
    await press("Отправить письмо");
    await press("Отправить ещё раз");

    expect(account.requestEmailChange).toHaveBeenCalledTimes(2);
    expect(account.requestEmailChange).toHaveBeenLastCalledWith("new@example.com");
    expect(text()).toContain("Мы отправили письмо на new@example.com.");
  });

  it("«Отменить» убирает ожидание и говорит об отмене", async () => {
    respond({ ok: true, data: user });
    await mount();

    await press("Изменить");
    await type("Новый email", "new@example.com");
    await press("Отправить письмо");
    await press("Отменить");

    expect(account.cancelEmailChange).toHaveBeenCalledTimes(1);
    expect(text()).toContain("Запрос на смену email отменён.");
    expect(button("Изменить")).toBeDefined();
    expect(text()).not.toContain("Мы отправили письмо на");
  });

  it("сеть при отправке: тост и введённый адрес на месте", async () => {
    respond({ ok: true, data: user });
    account.requestEmailChange.mockResolvedValue({ ok: false, network: true });
    await mount();

    await press("Изменить");
    await type("Новый email", "new@example.com");
    await press("Отправить письмо");

    expect(text()).toContain("Нет соединения. Попробуйте ещё раз.");
    expect(field("Новый email").value).toBe("new@example.com");
    expect(text()).not.toContain("Мы отправили письмо на");
  });

  it("401 при отправке гасит сессию", async () => {
    respond({ ok: true, data: user });
    account.requestEmailChange.mockResolvedValue({
      ok: false,
      code: "UNAUTHENTICATED",
      message: "Authentication required",
    });
    await mount();

    await press("Изменить");
    await type("Новый email", "new@example.com");
    await press("Отправить письмо");

    expect(store.clearSessionToken).toHaveBeenCalled();
  });
});

describe("личные данные: номер телефона", function phoneFields() {
  it.each(["GET", "PATCH"])("поздний 401 от %s телефона не завершает новую сессию", async function stalePhone401(method) {
    const next = { ...user, id: "another-user", name: "Ольга", nick: "olga" };
    const unauthorized = { ok: false, code: "UNAUTHENTICATED", message: "" } as const;
    let activeUser = user;
    let complete: (result: typeof unauthorized) => void = () => {};
    api.apiRequest.mockImplementation(async function answer(path: string, init?: { method?: string }) {
      if (path === "/api/v1/me/phone") {
        if (activeUser === user && (init?.method ?? "GET") === method) {
          return new Promise<typeof unauthorized>(function defer(resolve) { complete = resolve; });
        }
        return { ok: true, data: { phoneE164: activeUser === next ? "+12025550107" : null } };
      }
      if (path === "/api/v1/session") return { ok: true, data: { signedOut: true } };
      return { ok: true, data: activeUser };
    });
    await mount();
    if (method === "PATCH") {
      await type("Номер телефона", "+12025550101");
      await pressLabel("Сохранить номер телефона");
    }

    await act(async function changeOwner() {
      activeUser = next;
      switchAccount(next);
    });
    await act(async function staleReply() {
      complete(unauthorized);
    });
    expect(api.apiRequest.mock.calls.some(([path]) => path === "/api/v1/session")).toBe(false);
    expect(field("Номер телефона").value).toBe("+12025550107");
  });

  it("отдельно загружает, нормализует, сохраняет и удаляет номер", async function saveAndClear() {
    let phoneE164: string | null = "+12025550101";
    api.apiRequest.mockImplementation(async function answer(path: string, init?: {
      method?: string;
      body: { phoneE164: string | null };
    }) {
      if (path === "/api/v1/me/phone") {
        if (init?.method === "PATCH") phoneE164 = init.body.phoneE164;
        return { ok: true, data: { phoneE164 } };
      }
      return { ok: true, data: user };
    });
    await mount();
    expect(field("Номер телефона").value).toBe("+12025550101");
    await type("Номер телефона", "+1 (202) 555-0102");
    await pressLabel("Сохранить номер телефона");
    expect(api.apiRequest).toHaveBeenLastCalledWith("/api/v1/me/phone", {
      method: "PATCH", body: { phoneE164: "+12025550102" },
    });
    expect(field("Номер телефона").value).toBe("+12025550102");
    await type("Номер телефона", "");
    await pressLabel("Сохранить номер телефона");
    expect(api.apiRequest).toHaveBeenLastCalledWith("/api/v1/me/phone", {
      method: "PATCH", body: { phoneE164: null },
    });
    expect(field("Номер телефона").value).toBe("");
    expect(text()).toContain("Номер телефона удалён.");
  });

  it("отклоняет местный номер на клиенте и показывает конфликт под полем", async function validation() {
    respond({ ok: true, data: user });
    await mount();
    api.apiRequest.mockClear();
    await type("Номер телефона", "2025550101");
    await pressLabel("Сохранить номер телефона");
    expect(api.apiRequest).not.toHaveBeenCalled();
    expect(text()).toContain("Укажите номер с кодом страны, например +375…");
    api.apiRequest.mockResolvedValueOnce({ ok: false, code: "CONFLICT", message: "private details" });
    await type("Номер телефона", "+12025550101");
    await pressLabel("Сохранить номер телефона");
    expect(text()).toContain("Не получилось сохранить этот номер.");
    expect(text()).not.toContain("private details");
    expect(field("Номер телефона").value).toBe("+12025550101");
  });
});

describe("профиль: «О себе»", () => {
  it("показывает все поля, счётчик и выбранный уровень видимости", async () => {
    respond({ ok: true, data: user });
    await mount();

    expect(text()).toContain("О себе");
    expect(account.getMyProfile).toHaveBeenCalledTimes(1);
    expect(pickerButton("День рождения")?.textContent).toBe("Выбрать");
    const year = pickerButton("Год рождения");
    expect(year?.textContent).toBe("Не указан");
    expect(text()).toContain(
      "Год никому не показываем. Он может понадобиться для возрастных ограничений.",
    );
    // The hint is a description of the field, so the reader names it with the value.
    const describedBy = year?.getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    expect(document.getElementById(describedBy ?? "")?.textContent).toContain(
      "Год никому не показываем",
    );
    expect(pickerButton("Страна")?.textContent).toBe("Не указана");
    for (const label of ["Мужской", "Женский", "Не указан"]) {
      expect(
        container.querySelector(`[role="radio"][aria-label="${label}"]`),
        `радио «${label}»`,
      ).not.toBeNull();
    }
    expect(area("Обо мне").value).toBe("");
    expect(areaText("Обо мне")).toContain("0 из 500");

    const group = container.querySelector('[role="radiogroup"][aria-label="Кто видит мои данные"]');
    expect(group, "группа «Кто видит мои данные»").not.toBeNull();
    expect(
      Array.from(group?.querySelectorAll('[role="radio"]') ?? []).map(
        (node) => node.getAttribute("aria-label"),
      ),
    ).toEqual(["Никто", "Друзья", "Все"]);
    expect(inlineRadio("Друзья")?.getAttribute("aria-checked")).toBe("true");
    expect(inlineRadio("Никто")?.getAttribute("aria-checked")).toBe("false");
    expect(inlineRadio("Все")?.getAttribute("aria-checked")).toBe("false");
    // The hint lists what the setting opens and is read with the group.
    expect(text()).toContain(
      "Касается дня рождения без года, пола, страны и «О себе».",
    );
    expect(text()).toContain("Друзья также получают напоминание о вашем дне рождения.");
    expect(text()).toContain("Видимость «Моих дат» настраивается у каждой даты отдельно.");
    const groupDescribedBy = group?.getAttribute("aria-describedby");
    expect(groupDescribedBy).toBeTruthy();
    expect(document.getElementById(groupDescribedBy ?? "")?.textContent).toContain(
      "Касается дня рождения без года",
    );
  });

  it("29 февраля допустим, 30 февраля выбрать нельзя", async () => {
    respond({ ok: true, data: user });
    await mount();

    const layer = await openPicker("День рождения");
    expect(layer).not.toBeNull();
    await pressRadio(layer as HTMLElement, monthName(2));
    const options = Array.from(layer?.querySelectorAll<HTMLElement>('[role="radio"]') ?? []).map(
      (node) => (node.textContent ?? "").trim(),
    );
    expect(options).toContain("29");
    expect(options).not.toContain("30");
  });

  it("сохранённый день рождения — фразой, год — отдельным полем", async () => {
    respond({ ok: true, data: user });
    account.getMyProfile.mockResolvedValue({
      ok: true,
      data: { ...profile, birthDay: 14, birthMonth: 11, birthYear: 1990 },
    });
    await mount();

    expect(pickerButton("День рождения")?.textContent).toBe("14 ноября");
    expect(pickerButton("Год рождения")?.textContent).toBe("1990");
  });

  it("29 февраля показывается тем же днём, а не предыдущим (CLE-154)", async () => {
    respond({ ok: true, data: user });
    account.getMyProfile.mockResolvedValue({
      ok: true,
      data: { ...profile, birthDay: 29, birthMonth: 2 },
    });
    await mount();

    expect(pickerButton("День рождения")?.textContent).toBe("29 февраля");
  });

  it("годы: от текущего до 1900, будущего и 1899 нет", async () => {
    respond({ ok: true, data: user });
    await mount();

    const layer = await openPicker("Год рождения");
    expect(layer).not.toBeNull();
    const years = Array.from(layer?.querySelectorAll<HTMLElement>('[role="radio"]') ?? []).map(
      (node) => (node.textContent ?? "").trim(),
    );
    expect(years).toContain(String(new Date().getUTCFullYear()));
    expect(years).toContain("1900");
    expect(years).not.toContain("1899");
  });

  it("год рождения сохраняется без дня рождения", async () => {
    respond({ ok: true, data: user });
    account.updateMyProfile.mockResolvedValue({
      ok: true,
      data: { ...profile, birthYear: 1990 },
    });
    await mount();

    await pickOption("Год рождения", "1990");
    await pressLabel("Сохранить данные профиля");

    expect(account.updateMyProfile).toHaveBeenCalledWith({
      birthDay: null,
      birthMonth: null,
      birthYear: 1990,
      gender: null,
      country: null,
      about: null,
      profileVisibility: "FRIENDS",
    });
    expect(text()).toContain("Данные сохранены.");
  });

  it("счётчик «Обо мне» считает знаки и не пускает больше 500", async () => {
    respond({ ok: true, data: user });
    await mount();

    await typeInto(area("Обо мне"), "Привет");
    expect(areaText("Обо мне")).toContain("6 из 500");

    await typeInto(area("Обо мне"), "а".repeat(501));
    expect(areaText("Обо мне")).toContain("501 из 500");
    await pressLabel("Сохранить данные профиля");

    expect(account.updateMyProfile).not.toHaveBeenCalled();
    expect(areaText("Обо мне")).toContain("«Обо мне» — до 500 знаков.");
  });

  it("кнопка сохранения блока называется нейтрально: сохраняет весь профиль", async () => {
    respond({ ok: true, data: user });
    await mount();

    const save = controls(container).find(
      (node) => node.getAttribute("aria-label") === "Сохранить данные профиля",
    );
    expect(save, "кнопка «Сохранить данные профиля»").toBeDefined();
    // Видимая подпись остаётся короткой; диктор слышит, что сохранится весь блок.
    expect(save?.textContent).toContain("Сохранить");
  });

  it("«Сохранить» отправляет блок целиком, ДР — парой", async () => {
    respond({ ok: true, data: user });
    account.getMyProfile.mockResolvedValue({ ok: true, data: { ...profile, country: "BY" } });
    const saved: MyProfile = {
      ...profile,
      birthDay: 14,
      birthMonth: 11,
      gender: "FEMALE",
      country: "BY",
      about: "Люблю книги",
      profileVisibility: "NOBODY",
      profileVisibleToFriends: false,
    };
    account.updateMyProfile.mockResolvedValue({ ok: true, data: saved });
    await mount();

    await pickBirthday(monthName(11), 14);
    await pickOption("Год рождения", "1990");
    await press("Женский");
    await typeInto(area("Обо мне"), "  Люблю книги  ");
    await pressInlineRadio("Никто");
    await pressLabel("Сохранить данные профиля");

    expect(account.updateMyProfile).toHaveBeenCalledWith({
      birthDay: 14,
      birthMonth: 11,
      birthYear: 1990,
      gender: "FEMALE",
      country: "BY",
      about: "Люблю книги",
      profileVisibility: "NOBODY",
    });
    expect(text()).toContain("Данные сохранены.");
  });

  it("радио «Кто видит мои данные» меняет уровень", async () => {
    respond({ ok: true, data: user });
    await mount();

    expect(inlineRadio("Друзья")?.getAttribute("aria-checked")).toBe("true");
    await pressInlineRadio("Все");
    expect(inlineRadio("Все")?.getAttribute("aria-checked")).toBe("true");
    expect(inlineRadio("Друзья")?.getAttribute("aria-checked")).toBe("false");
    expect(inlineRadio("Никто")?.getAttribute("aria-checked")).toBe("false");
  });

  it("ошибка страны от сервера показывается под полем", async () => {
    respond({ ok: true, data: user });
    account.updateMyProfile.mockResolvedValue({
      ok: false,
      code: "VALIDATION",
      message: "",
      field: "country",
    });
    await mount();

    await pressLabel("Сохранить данные профиля");

    expect(text()).toContain("Выберите страну из списка.");
    expect(text()).not.toContain("Данные сохранены.");
    const alert = Array.from(container.querySelectorAll('[role="alert"]')).find(
      (node) => node.textContent === "Выберите страну из списка.",
    );
    expect(alert, "ошибка страны").toBeDefined();
    expect(alert?.hasAttribute("aria-live")).toBe(false);
  });

  it("ошибка года от сервера — под полем, alert без aria-live", async () => {
    respond({ ok: true, data: user });
    account.updateMyProfile.mockResolvedValue({
      ok: false,
      code: "VALIDATION",
      message: "",
      field: "birthYear",
    });
    await mount();

    await pressLabel("Сохранить данные профиля");

    const alert = Array.from(container.querySelectorAll('[role="alert"]')).find(
      (node) => node.textContent === "Выберите год из списка.",
    );
    expect(alert, "ошибка года").toBeDefined();
    expect(alert?.hasAttribute("aria-live")).toBe(false);
    // The error replaces the hint as the description of the field.
    const describedBy = pickerButton("Год рождения")?.getAttribute("aria-describedby");
    expect(document.getElementById(describedBy ?? "")?.textContent).toBe(
      "Выберите год из списка.",
    );
    expect(text()).not.toContain("Данные сохранены.");
  });

  it("если «О себе» не загрузилось, есть «Повторить»", async () => {
    respond({ ok: true, data: user });
    account.getMyProfile.mockResolvedValueOnce({ ok: false, network: true });
    await mount();

    expect(text()).toContain("Не получилось загрузить данные профиля. Проверьте сеть.");
    account.getMyProfile.mockResolvedValueOnce({ ok: true, data: profile });
    await press("Повторить");

    expect(area("Обо мне")).toBeDefined();
  });

  it("401 при загрузке «О себе» гасит сессию", async () => {
    respond({ ok: true, data: user });
    account.getMyProfile.mockResolvedValue({
      ok: false,
      code: "UNAUTHENTICATED",
      message: "",
    });
    await mount();
    await settle(20);

    expect(store.clearSessionToken).toHaveBeenCalled();
  });
});

describe("профиль: мои даты", () => {
  it("показывает свои даты с датой и видимостью, без года если его нет", async () => {
    respond({ ok: true, data: user });
    datesApi.listMyDates.mockResolvedValue({
      ok: true,
      data: [
        storedDate(),
        storedDate({
          id: "d2",
          title: "День рождения мамы",
          day: 2,
          month: 9,
          year: 1958,
          visibility: "EVERYONE",
          yearVisibility: "FRIENDS",
        }),
      ],
    });
    await mount();

    expect(text()).toContain("Мои даты");
    expect(text()).toContain("Годовщина свадьбы");
    expect(text()).toContain("14.03");
    expect(text()).not.toContain("14.03.2000");
    expect(text()).toContain("02.09.1958");
    expect(text()).toContain("год: Друзья");
  });

  it("добавляет дату: поля, умолчания «Друзья» и «Только я»", async () => {
    respond({ ok: true, data: user });
    await mount();

    await press("Добавить дату");
    expect(text()).toContain("Новая дата");
    expect(pickerButton("Кто видит дату")?.textContent).toBe("Друзья");
    expect(pickerButton("Кто видит год")).toBeUndefined();

    await type("Название", "  Годовщина свадьбы  ");
    await pickOption("Дата, месяц", monthName(3));
    await pickOption("Дата, день", "14");
    await press("Сохранить дату");

    expect(datesApi.createMyDate).toHaveBeenCalledWith({
      title: "Годовщина свадьбы",
      day: 14,
      month: 3,
      year: null,
      visibility: "FRIENDS",
      yearVisibility: "ONLY_ME",
    });
    expect(text()).toContain("Дата сохранена.");
    expect(text()).toContain("Годовщина свадьбы");
  });

  it("год и его видимость: поле года открывает второй переключатель", async () => {
    respond({ ok: true, data: user });
    await mount();

    await press("Добавить дату");
    await pickOption("Дата, месяц", monthName(2));
    await pickOption("Дата, день", "29");
    await type("Год (необязательно)", "2024");
    expect(pickerButton("Кто видит год")?.textContent).toBe("Только я");
    await pickOption("Кто видит год", "Все");

    await type("Название", "Високосный день");
    await press("Сохранить дату");

    expect(datesApi.createMyDate).toHaveBeenCalledWith({
      title: "Високосный день",
      day: 29,
      month: 2,
      year: 2024,
      visibility: "FRIENDS",
      yearVisibility: "EVERYONE",
    });
  });

  it("29 февраля в невисокосном году больше не предлагается: день сбрасывается", async () => {
    respond({ ok: true, data: user });
    await mount();

    await press("Добавить дату");
    await pickOption("Дата, месяц", monthName(2));
    await pickOption("Дата, день", "29");
    await type("Год (необязательно)", "2023");
    await type("Название", "Високосный день");
    await press("Сохранить дату");

    expect(datesApi.createMyDate).not.toHaveBeenCalled();
    expect(text()).toContain("Выберите день и месяц.");
  });

  it("год из будущего не уходит на сервер", async () => {
    respond({ ok: true, data: user });
    await mount();

    await press("Добавить дату");
    await pickOption("Дата, месяц", monthName(3));
    await pickOption("Дата, день", "14");
    await type("Год (необязательно)", "2999");
    await type("Название", "Будущая дата");
    await press("Сохранить дату");

    expect(datesApi.createMyDate).not.toHaveBeenCalled();
    expect(text()).toContain("Год не может быть в будущем.");
  });

  it("правит дату: форма заполнена, уходит полное тело", async () => {
    respond({ ok: true, data: user });
    datesApi.listMyDates.mockResolvedValue({ ok: true, data: [storedDate()] });
    datesApi.updateMyDate.mockResolvedValue({
      ok: true,
      data: storedDate({ title: "Годовщина" }),
    });
    await mount();

    await pressLabel("Изменить дату «Годовщина свадьбы»");
    expect(field("Название").value).toBe("Годовщина свадьбы");
    await type("Название", "Годовщина");
    await press("Сохранить дату");

    expect(datesApi.updateMyDate).toHaveBeenCalledWith("d1", {
      title: "Годовщина",
      day: 14,
      month: 3,
      year: null,
      visibility: "FRIENDS",
      yearVisibility: "ONLY_ME",
    });
    expect(text()).toContain("Годовщина");
    expect(text()).toContain("Дата сохранена.");
  });

  it("удаляет дату только после подтверждения", async () => {
    respond({ ok: true, data: user });
    datesApi.listMyDates.mockResolvedValue({ ok: true, data: [storedDate()] });
    await mount();

    await pressLabel("Удалить дату «Годовщина свадьбы»");
    const layer = dialogElement();
    expect(layer?.textContent).toContain("Удалить дату «Годовщина свадьбы»?");
    await act(async () => {
      controls(layer ?? document).find((node) => node.textContent === "Удалить")?.dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      );
    });
    await settle(10);

    expect(datesApi.deleteMyDate).toHaveBeenCalledWith("d1");
    expect(text()).toContain("Дата удалена.");
    expect(text()).not.toContain("Годовщина свадьбы");
  });

  it("десять дат: «Добавить дату» недоступна и объясняет почему", async () => {
    respond({ ok: true, data: user });
    datesApi.listMyDates.mockResolvedValue({
      ok: true,
      data: Array.from({ length: 10 }, function makeDate(_, index) {
        return storedDate({ id: `d${index}`, title: `Дата ${index + 1}` });
      }),
    });
    await mount();

    const add = button("Добавить дату");
    expect(add).toBeDefined();
    expect((add as HTMLButtonElement).disabled).toBe(true);
    expect(text()).toContain("Можно добавить до 10 дат. Удалите одну, чтобы добавить новую.");
  });

  it("одиннадцатая дата от сервера: тост с понятным текстом и перечитывание", async () => {
    respond({ ok: true, data: user });
    await mount();

    datesApi.createMyDate.mockResolvedValue({
      ok: false,
      code: "VALIDATION",
      message: "Invalid input",
      reason: "DATES_LIMIT",
    });
    await press("Добавить дату");
    await type("Название", "Ещё одна дата");
    await pickOption("Дата, месяц", monthName(3));
    await pickOption("Дата, день", "14");
    await press("Сохранить дату");

    expect(text()).toContain("Можно добавить до 10 дат. Удалите одну, чтобы добавить новую.");
    // The list is read back, because the count shown was stale.
    expect(datesApi.listMyDates).toHaveBeenCalledTimes(2);
  });

  it("если даты не загрузились, есть «Повторить»", async () => {
    respond({ ok: true, data: user });
    datesApi.listMyDates.mockResolvedValueOnce({ ok: false, network: true });
    await mount();

    expect(text()).toContain("Не получилось загрузить даты. Проверьте сеть.");
    datesApi.listMyDates.mockResolvedValueOnce({ ok: true, data: [storedDate()] });
    await press("Повторить");

    expect(text()).toContain("Годовщина свадьбы");
  });
});

describe("личные данные: 360 px", () => {
  it("поля остаются на месте", async () => {
    Object.defineProperty(document.documentElement, "clientWidth", {
      configurable: true,
      value: 360,
    });
    window.dispatchEvent(new Event("resize"));
    respond({ ok: true, data: user });
    await mount();

    expect(field("Имя").value).toBe("Аня");
    expect(field("Ник").value).toBe("anya");
  });
});
