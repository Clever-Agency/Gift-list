// @vitest-environment happy-dom
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAppThemePreference } from "./app-theme";
import { readThemePreference, writeThemePreference } from "./theme-storage";

vi.mock("./theme-storage", () => ({
  readThemePreference: vi.fn(),
  writeThemePreference: vi.fn(),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const read = vi.mocked(readThemePreference);
const write = vi.mocked(writeThemePreference);
let preference: ReturnType<typeof useAppThemePreference>;
let root: Root;

function ThemeProbe() {
  const current = useAppThemePreference();
  useEffect(function publishPreference() {
    preference = current;
  }, [current]);
  return null;
}

ThemeProbe.displayName = "ThemeProbe";

async function mount() {
  await act(async function render() {
    root.render(<ThemeProbe />);
  });
}

beforeEach(function prepare() {
  vi.resetAllMocks();
  preference = null;
  root = createRoot(document.createElement("div"));
});

afterEach(async function cleanup() {
  await act(async function unmount() {
    root.unmount();
  });
});

describe("локальная тема приложения", function appTheme() {
  it.each([
    [null, "light"],
    ["light", "light"],
    ["dark", "dark"],
    ["unknown", "light"],
  ] as const)("восстанавливает из %s тему %s", async function restore(saved, expected) {
    read.mockResolvedValue(saved);
    await mount();
    expect(preference?.theme).toBe(expected);
    expect(write).not.toHaveBeenCalled();
  });

  it("дожидается чтения и запускается в светлой теме при отказе хранилища", async function failedRead() {
    let rejectRead!: (error: Error) => void;
    read.mockReturnValue(new Promise(function holdRead(_, reject) {
      rejectRead = reject;
    }));

    await mount();
    expect(preference).toBeNull();

    await act(async function failRead() {
      rejectRead(new Error("storage unavailable"));
    });
    expect(preference?.theme).toBe("light");
  });

  it.each([true, false])("сохраняет последний выбор после пересекающихся нажатий (ошибка первой записи: %s)", async function overlappingWrites(failFirst) {
    let persisted = "light";
    let finishFirst!: () => void;
    read.mockImplementation(async function readSaved() {
      return persisted;
    });
    write.mockImplementationOnce(function delayFirst(theme) {
      return new Promise(function holdWrite(resolve, reject) {
        finishFirst = function finish() {
          if (failFirst) {
            reject(new Error("storage unavailable"));
            return;
          }
          persisted = theme;
          resolve();
        };
      });
    });
    write.mockImplementation(async function writeNext(theme) {
      persisted = theme;
    });
    await mount();

    await act(async function chooseDark() {
      preference?.setTheme("dark");
    });
    expect(preference?.theme).toBe("dark");

    await act(async function chooseLight() {
      preference?.setTheme("light");
    });
    expect(preference?.theme).toBe("light");
    expect(write.mock.calls).toEqual([["dark"]]);

    await act(async function completeWrites() {
      finishFirst();
    });
    expect(write.mock.calls).toEqual([["dark"], ["light"]]);

    await act(async function restart() {
      root.unmount();
    });
    root = createRoot(document.createElement("div"));
    await mount();
    expect(preference?.theme).toBe("light");
  });

  it("при сбое записи сохраняет выбранную тему до перезапуска", async function failedWrite() {
    read.mockResolvedValue("light");
    write.mockRejectedValue(new Error("storage unavailable"));
    await mount();

    await act(async function chooseDark() {
      preference?.setTheme("dark");
    });
    expect(preference?.theme).toBe("dark");
    expect(write).toHaveBeenCalledExactlyOnceWith("dark");

    await act(async function restart() {
      root.unmount();
    });
    root = createRoot(document.createElement("div"));
    await mount();
    expect(preference?.theme).toBe("light");
  });
});
