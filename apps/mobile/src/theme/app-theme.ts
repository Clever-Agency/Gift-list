import type { ThemeName } from "@gift-list/ui";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { readThemePreference, writeThemePreference } from "./theme-storage";

type AppTheme = {
  theme: ThemeName;
  setTheme: (theme: ThemeName) => void;
};

export const AppThemeContext = createContext<AppTheme | null>(null);

export function useAppTheme() {
  const preference = useContext(AppThemeContext);
  if (!preference) throw new Error("Missing AppThemeContext in the Expo root layout");
  return preference;
}

export function useAppThemePreference(): AppTheme | null {
  const [theme, setThemeState] = useState<ThemeName | null>(null);
  const pendingWrite = useRef(Promise.resolve());

  useEffect(function restoreTheme() {
    let active = true;

    async function restore() {
      let saved: string | null = null;
      try {
        saved = await readThemePreference();
      } catch {
        // Если хранилище недоступно, приложение запускается в светлой теме.
      }
      if (active) setThemeState(saved === "dark" ? "dark" : "light");
    }

    void restore();
    return function cancelRestore() {
      active = false;
    };
  }, []);

  const setTheme = useCallback(function selectTheme(next: ThemeName) {
    setThemeState(next);
    // Записи выполняются по порядку, даже если пользователь переключает тему,
    // пока SecureStore сохраняет предыдущий выбор.
    pendingWrite.current = pendingWrite.current.then(async function writeNextTheme() {
      try {
        await writeThemePreference(next);
      } catch {
        // Выбранная тема действует до закрытия приложения.
      }
    });
  }, []);

  return theme === null ? null : { theme, setTheme };
}
