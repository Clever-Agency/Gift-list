import type { ThemeName } from "@gift-list/ui";
import * as SecureStore from "expo-secure-store";
import { APP_THEME_KEY } from "./theme-storage-key";

export function readThemePreference(): Promise<string | null> {
  return SecureStore.getItemAsync(APP_THEME_KEY);
}

export function writeThemePreference(theme: ThemeName): Promise<void> {
  return SecureStore.setItemAsync(APP_THEME_KEY, theme);
}
