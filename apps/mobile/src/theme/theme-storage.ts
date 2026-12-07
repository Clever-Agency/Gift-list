import type { ThemeName } from "@gift-list/ui";
import { APP_THEME_KEY } from "./theme-storage-key";

export async function readThemePreference(): Promise<string | null> {
  return globalThis.localStorage?.getItem(APP_THEME_KEY) ?? null;
}

export async function writeThemePreference(theme: ThemeName): Promise<void> {
  globalThis.localStorage?.setItem(APP_THEME_KEY, theme);
}
