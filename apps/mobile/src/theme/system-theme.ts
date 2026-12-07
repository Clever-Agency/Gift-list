import type { ThemeName } from "@gift-list/ui";

export function applySystemTheme(theme: ThemeName, background: string) {
  document.documentElement.style.colorScheme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", background);
}
