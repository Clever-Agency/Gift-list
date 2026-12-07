import { Appearance } from "react-native";

export const applySystemTheme: typeof import("./system-theme").applySystemTheme =
  function applySystemTheme(theme) {
    Appearance.setColorScheme(theme);
  };
