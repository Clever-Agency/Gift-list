import { CalendarCheck, Heart, Home, Settings, Users } from "@gift-list/ui";
import type { ComponentType } from "react";

/**
 * `DESIGN.md` → «Навигация приложения» (рев. 2026-11-29, D-69) and
 * `EXPERIENCE.md` → «Навигация приложения»: the five sections in their one order —
 * «Главная · Мой вишлист · Сообщество · Брони · Настройки». Both navigations read
 * this list: the side menu draws the icon with the label, the bottom bar the icon
 * alone with the label left to the screen reader.
 *
 * The bottom bar is not a `TabTrigger` list: the bar lives above the whole `(app)`
 * stack, so a section is a URL transition, not a local tab. `TAB_TRIGGERS` below is
 * only what the hidden `(tabs)` navigator needs.
 */
export type NavKey = "home" | "wishlist" | "community" | "reservations" | "settings";

export type NavSection = {
  key: NavKey;
  /** The `TabTrigger` name of the hidden navigator, not a route file name. */
  name: NavKey;
  /**
   * The one address of the section. «Мой вишлист» is the address of the signed-in
   * person, so it carries the `{nick}` placeholder resolved by `navHref`.
   */
  href: string;
  /** The section glyph, 24 px in both navigations. */
  Icon: ComponentType<{ color?: string }>;
  /** The section name in `app.nav`: the side-menu label and the tab's `aria-label`. */
  label: NavKey;
  /** The section carries the incoming friend-request count (`app.nav.communityBadge`). */
  badge: boolean;
};

/** The five sections of D-69, in the order of the product. */
export const NAV_SECTIONS: readonly NavSection[] = [
  {
    key: "home",
    name: "home",
    href: "/",
    Icon: Home,
    label: "home",
    badge: false,
  },
  {
    key: "wishlist",
    name: "wishlist",
    href: "/u/{nick}",
    Icon: Heart,
    label: "wishlist",
    badge: false,
  },
  {
    key: "community",
    name: "community",
    href: "/community/friends",
    Icon: Users,
    label: "community",
    badge: true,
  },
  {
    key: "reservations",
    name: "reservations",
    href: "/reservations",
    Icon: CalendarCheck,
    label: "reservations",
    badge: false,
  },
  {
    key: "settings",
    name: "settings",
    href: "/settings",
    Icon: Settings,
    label: "settings",
    badge: false,
  },
];

const NICK_PLACEHOLDER = "{nick}";

/**
 * The address of a section. «Мой вишлист» needs the nick of the signed-in person;
 * without a ready session (`error`) it falls back to the home page instead of a
 * half-built `/u/` address, and the item still stays in place.
 */
export function navHref(section: NavSection, nick?: string | null): string {
  if (!section.href.includes(NICK_PLACEHOLDER)) return section.href;
  if (!nick) return "/";
  return section.href.replace(NICK_PLACEHOLDER, encodeURIComponent(nick));
}

/**
 * The routes of the headless `Tabs` navigator (`(tabs)/_layout.tsx`). The visible
 * navigation does not draw them any more (D-69), but the navigator keeps each
 * route's own state and the Android rule `backBehavior: "firstRoute"`; the first
 * route stays `/`, so «назад» on the root of any tab first reaches «Главная» and
 * then collapses the app. The legacy `search`, `friends` and `profile` routes stay
 * as the navigator's screens because Story 6.9 turned their files into redirects
 * to `/community/search`, `/community/friends` and `/settings/personal`: the
 * address must still mount a screen, even one that immediately leaves.
 */
export const TAB_TRIGGERS = [
  { type: "internal" as const, name: "wishlist", href: "/" },
  { type: "internal" as const, name: "search", href: "/search" },
  { type: "internal" as const, name: "friends", href: "/friends" },
  { type: "internal" as const, name: "reservations", href: "/reservations" },
  { type: "internal" as const, name: "profile", href: "/profile" },
];

/**
 * The one configuration of the tabs navigator (`(tabs)/_layout.tsx`). `firstRoute`
 * is the Android rule of `EXPERIENCE.md` → Навигация: «назад» on the root of any
 * tab first goes to «Главная» (the first entry, `/`), and «Главная» itself then
 * collapses the app.
 */
export const TABS_NAVIGATOR_OPTIONS = {
  triggers: TAB_TRIGGERS,
  backBehavior: "firstRoute" as const,
};

/** The section a path belongs to; only the exact root counts, as in the side menu. */
export function sectionOf(pathname: string, nick?: string | null): NavSection | undefined {
  const path = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  return NAV_SECTIONS.find(function sameHref(item) {
    return navHref(item, nick) === path;
  });
}
