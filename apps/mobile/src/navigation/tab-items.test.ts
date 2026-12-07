// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  NAV_SECTIONS,
  TAB_TRIGGERS,
  TABS_NAVIGATOR_OPTIONS,
  navHref,
  sectionOf,
} from "./tab-items";

/**
 * The one list of the five sections (Story 6.9, D-69): order, addresses, icons,
 * the `app.nav` label keys and the single badge of «Сообщество». Both navigations —
 * the bottom tabs and the side menu — read it, so the test fixes the list itself,
 * not a copy of it in one of them. The hidden tabs navigator keeps its own routes
 * (`TAB_TRIGGERS`), because the visible bar lives outside it.
 */
const root = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const app = JSON.parse(
  readFileSync(join(root, "packages/contracts/src/i18n/ru/app.json"), "utf8"),
) as { nav: Record<string, string> };

/** `app.nav` resolves the way `useTranslations("app.nav")` prefixes it. */
function nav(key: string): string {
  const value = app.nav[key];
  if (typeof value !== "string") throw new Error(`Нет строки app.nav.${key}`);
  return value;
}

describe("NAV_SECTIONS: пять разделов D-69", () => {
  it("порядок «Главная · Мой вишлист · Сообщество · Брони · Настройки»", () => {
    expect(NAV_SECTIONS.map((item) => item.key)).toEqual([
      "home",
      "wishlist",
      "community",
      "reservations",
      "settings",
    ]);
    expect(NAV_SECTIONS.map((item) => navHref(item, "anya"))).toEqual([
      "/",
      "/u/anya",
      "/community/friends",
      "/reservations",
      "/settings",
    ]);
  });

  it("«Мой вишлист» — адрес вошедшего, без ника — главная, а не половина адреса", () => {
    const wishlist = NAV_SECTIONS.find((item) => item.key === "wishlist");
    expect(wishlist).toBeDefined();
    expect(navHref(wishlist!, "anna.maria")).toBe("/u/anna.maria");
    // The nick is a path segment: characters that need it are encoded.
    expect(navHref(wishlist!, "аня")).toBe("/u/%D0%B0%D0%BD%D1%8F");
    expect(navHref(wishlist!, undefined)).toBe("/");
    expect(navHref(wishlist!, null)).toBe("/");
  });

  it("адреса и имена триггеров скрытого навигатора не повторяются", () => {
    expect(new Set(TAB_TRIGGERS.map((item) => item.href)).size).toBe(TAB_TRIGGERS.length);
    expect(new Set(TAB_TRIGGERS.map((item) => item.name)).size).toBe(TAB_TRIGGERS.length);
    expect(new Set(NAV_SECTIONS.map((item) => item.name)).size).toBe(NAV_SECTIONS.length);
  });

  it("подписи — из app.nav, одни и те же в меню и у диктора", () => {
    expect(NAV_SECTIONS.map((item) => nav(item.label))).toEqual([
      "Главная",
      "Мой вишлист",
      "Сообщество",
      "Брони",
      "Настройки",
    ]);
  });

  it("badge — только у «Сообщества»", () => {
    expect(NAV_SECTIONS.filter((item) => item.badge).map((item) => item.key)).toEqual([
      "community",
    ]);
  });

  it("у каждого раздела своя иконка 24 px", () => {
    for (const item of NAV_SECTIONS) {
      expect(typeof item.Icon).toBe("function");
    }
    expect(new Set(NAV_SECTIONS.map((item) => item.Icon)).size).toBe(NAV_SECTIONS.length);
  });

  it("скрытый навигатор держит только живые экраны (tabs), старые адреса — в стеке", () => {
    expect(TAB_TRIGGERS).toEqual([
      { type: "internal", name: "wishlist", href: "/" },
      { type: "internal", name: "reservations", href: "/reservations" },
    ]);
    // Story 6.9 / CLE-152: redirect screens answer old addresses from `(app)`,
    // so they must not come back as hidden tabs.
    for (const legacy of ["/search", "/friends", "/profile"]) {
      expect(TAB_TRIGGERS.map((item) => item.href)).not.toContain(legacy);
    }
  });

  it("раздел узнаётся только по точному корню, вложенные экраны — не раздел", () => {
    expect(sectionOf("/", "anya")?.key).toBe("home");
    expect(sectionOf("/reservations/", "anya")?.key).toBe("reservations");
    expect(sectionOf("/settings", "anya")?.key).toBe("settings");
    expect(sectionOf("/community/friends", "anya")?.key).toBe("community");
    expect(sectionOf("/u/anya", "anya")?.key).toBe("wishlist");
    expect(sectionOf("/u/anya", "sergey")).toBeUndefined();
    expect(sectionOf("/u/anya")).toBeUndefined();
    expect(sectionOf("/gifts/new", "anya")).toBeUndefined();
    // The legacy roots are not sections any more; they are handled as redirects.
    expect(sectionOf("/friends", "anya")).toBeUndefined();
    expect(sectionOf("/profile", "anya")).toBeUndefined();
  });

  it("Android «назад» с корня вкладки ведёт в «Главную»: firstRoute и первый маршрут /", () => {
    // `backBehavior: "firstRoute"` returns to the first route of the navigator;
    // the first route must stay «Главная», or «назад» would lead elsewhere.
    expect(TABS_NAVIGATOR_OPTIONS.backBehavior).toBe("firstRoute");
    expect(TABS_NAVIGATOR_OPTIONS.triggers).toBe(TAB_TRIGGERS);
    expect(TABS_NAVIGATOR_OPTIONS.triggers[0]?.href).toBe("/");
  });
});
