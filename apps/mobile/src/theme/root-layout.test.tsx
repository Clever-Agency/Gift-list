// @vitest-environment happy-dom
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import RootLayout from "../../app/_layout";
import { useAppTheme } from "./app-theme";

const mocks = vi.hoisted(function createMocks() {
  return {
    fonts: vi.fn(),
    hideSplash: vi.fn(async () => {}),
    holdSplash: vi.fn(async () => {}),
    readTheme: vi.fn(),
    writeTheme: vi.fn(async () => {}),
  };
});

vi.mock("@expo-google-fonts/lora", () => ({ Lora_600SemiBold: 1 }));
vi.mock("@expo-google-fonts/manrope", () => ({
  Manrope_400Regular: 1, Manrope_500Medium: 1, Manrope_600SemiBold: 1,
}));
vi.mock("expo-font", () => ({ useFonts: mocks.fonts }));
vi.mock("expo-localization", () => ({ getLocales: () => [{ languageTag: "ru" }] }));
vi.mock("expo-splash-screen", () => ({
  hideAsync: mocks.hideSplash, preventAutoHideAsync: mocks.holdSplash,
}));
vi.mock("expo-status-bar", () => ({
  StatusBar: function StatusBar({ style }: { style: string }) {
    return <span data-testid="status-bar" data-style={style} />;
  },
}));
vi.mock("expo-router", () => ({
  DarkTheme: { dark: true, colors: {} },
  DefaultTheme: { dark: false, colors: {} },
  ThemeProvider: function ThemeProvider({ children, value }: {
    children: ReactNode;
    value: { dark: boolean; colors: { background: string } };
  }) {
    return <div data-testid="navigation" data-dark={value.dark} data-background={value.colors.background}>{children}</div>;
  },
  Stack: function Stack({ screenOptions }: { screenOptions: { contentStyle: { backgroundColor: string } } }) {
    return <TestRoute background={screenOptions.contentStyle.backgroundColor} />;
  },
  usePathname: () => "/settings/app",
}));
vi.mock("@/theme/theme-storage", () => ({
  readThemePreference: mocks.readTheme, writeThemePreference: mocks.writeTheme,
}));
vi.mock("@/session/auth-context", () => ({
  AuthProvider: passthrough,
  useAuth: () => ({ state: { status: "loading" }, community: null }),
}));
vi.mock("@/app-version/app-version-gate", () => ({ AppVersionGate: passthrough }));
vi.mock("@/navigation/invite-badge", () => ({ InviteBadgeProvider: passthrough }));
vi.mock("@/navigation/notification-badge-provider", () => ({ NotificationBadgeProvider: passthrough }));
vi.mock("@/community/use-contact-permission", () => ({ useContactPermission: vi.fn() }));
vi.mock("react-native-safe-area-context", () => ({ SafeAreaProvider: passthrough }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function passthrough({ children }: { children: ReactNode }) {
  return children;
}

function TestRoute({ background }: { background: string }) {
  const { setTheme } = useAppTheme();
  function chooseLight() {
    setTheme("light");
  }
  return (
    <div data-testid="route" data-background={background}>
      <label>
        Название
        <input />
      </label>
      <button type="button" onClick={chooseLight}>Светлая тема</button>
    </div>
  );
}

TestRoute.displayName = "TestRoute";

afterEach(function resetSystemTheme() {
  document.documentElement.style.removeProperty("color-scheme");
  document.querySelector('meta[name="theme-color"]')?.remove();
});

describe("палитра корневого экрана", function rootTheme() {
  it.each([true, false])("ждёт настройки и шрифты, сохраняет маршрут при смене темы (шрифты раньше: %s)", async function startup(fontsFirst) {
    const container = document.body.appendChild(document.createElement("div"));
    const root = createRoot(container);
    const themeColor = document.head.appendChild(document.createElement("meta"));
    themeColor.name = "theme-color";
    mocks.hideSplash.mockClear();
    mocks.writeTheme.mockClear();
    mocks.fonts.mockReturnValue([false, null]);
    let finishRead!: (value: string) => void;
    mocks.readTheme.mockReturnValue(new Promise(function holdRead(resolve) {
      finishRead = resolve;
    }));

    async function renderLayout() {
      await act(async function render() { root.render(<RootLayout />); });
    }

    async function loadFonts() {
      mocks.fonts.mockReturnValue([true, null]);
      await renderLayout();
    }

    async function restoreTheme() {
      await act(async function resolveStorage() { finishRead("dark"); });
    }

    function expectAppearance(dark: boolean, background: string) {
      expect(container.querySelector('[data-testid="navigation"]')?.getAttribute("data-dark")).toBe(String(dark));
      expect(container.querySelector('[data-testid="navigation"]')?.getAttribute("data-background")).toBe(background);
      expect(container.querySelector('[data-testid="route"]')?.getAttribute("data-background")).toBe(background);
      expect(container.querySelector('[data-testid="status-bar"]')?.getAttribute("data-style")).toBe(dark ? "light" : "dark");
      expect(document.documentElement.style.colorScheme).toBe(dark ? "dark" : "light");
      expect(themeColor.content).toBe(background);
    }

    try {
      await renderLayout();
      expect(mocks.holdSplash).toHaveBeenCalledOnce();
      await (fontsFirst ? loadFonts() : restoreTheme());
      expect(container.querySelector('[data-testid="route"]')).toBeNull();
      expect(mocks.hideSplash).not.toHaveBeenCalled();

      await (fontsFirst ? restoreTheme() : loadFonts());
      expectAppearance(true, "#0E0E20");
      expect(mocks.hideSplash).toHaveBeenCalledOnce();
      const field = container.querySelector("input")!;
      field.value = "Плед";
      field.focus();

      await act(async function switchTheme() { container.querySelector("button")?.click(); });
      expectAppearance(false, "#F3F1EC");
      expect(container.querySelector("input")).toBe(field);
      expect(document.activeElement).toBe(field);
      expect(field.value).toBe("Плед");
      expect(mocks.writeTheme).toHaveBeenCalledExactlyOnceWith("light");
      expect(mocks.hideSplash).toHaveBeenCalledOnce();
    } finally {
      await act(async function unmount() { root.unmount(); });
      container.remove();
    }
  });
});
