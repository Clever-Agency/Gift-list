import { usePathname } from "expo-router";
import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import { useOwnNick } from "./own-nick";
import { sectionOf, type NavKey } from "./tab-items";

/**
 * AD-30, D-50, D-69: navigation is on every signed-in screen, and the selected
 * item is the section the visitor came from. A root section is its own section. A
 * nested screen (`/settings/personal`, `/gifts/:id`, `/wishlist/:token`,
 * `/community/search`, …) keeps the last root section that was open; a cold start
 * on such a screen has no such root, so the route itself decides:
 *
 * - `/gifts/*` and `/wishlist/*` → «Мой вишлист»;
 * - `/u/{мой ник}` → «Мой вишлист», any other `/u/*` → «Сообщество» (это страница
 *   человека из сообщества; Story 6.9 разрешает «Сообщество» или ничего);
 * - `/community/*`, `/friends/*` (старый адрес), `/search` и `/invite/*` →
 *   «Сообщество»;
 * - `/settings/*` and the legacy `/profile` → «Настройки»;
 * - `/notifications` → no bottom tab (the side menu marks its own item).
 *
 * The origin lives in a ref, not in state: it only changes when a root section is
 * entered, and the consumers already re-render on `usePathname()`.
 */
const NOTIFICATIONS_PATH = "/notifications";

type NestedSection = { prefix: string; key: NavKey };

const NESTED_SECTIONS: readonly NestedSection[] = [
  { prefix: "/gifts", key: "wishlist" },
  { prefix: "/wishlist", key: "wishlist" },
  { prefix: "/community", key: "community" },
  { prefix: "/friends", key: "community" },
  { prefix: "/search", key: "community" },
  { prefix: "/invite", key: "community" },
  { prefix: "/settings", key: "settings" },
  { prefix: "/profile", key: "settings" },
];

/** `/notifications` and its subpaths belong to the side-menu item only. */
export function isNotificationsPath(pathname: string): boolean {
  const path = trimTrailingSlash(pathname);
  return path === NOTIFICATIONS_PATH || path.startsWith(`${NOTIFICATIONS_PATH}/`);
}

/** The section a nested route belongs to when there is no remembered origin. */
export function sectionForNestedPath(
  pathname: string,
  nick?: string | null,
): NavKey | undefined {
  const path = trimTrailingSlash(pathname);

  if (path === "/u" || path.startsWith("/u/")) {
    // The own wishlist is one of the five sections; another person's page is a
    // screen of «Сообщество» (Story 6.9).
    if (nick && path === `/u/${encodeURIComponent(nick)}`) return "wishlist";
    return "community";
  }

  return NESTED_SECTIONS.find(function matchesPrefix(item) {
    return path === item.prefix || path.startsWith(`${item.prefix}/`);
  })?.key;
}

function trimTrailingSlash(pathname: string): string {
  return pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
}

type LastSection = { current: NavKey | null };

const LastSectionContext = createContext<LastSection | null>(null);

/**
 * Remembers the last root section of the signed-in stack. Mounted once, above the
 * whole `(app)` stack, so a nested screen does not lose the origin on the way.
 */
export function ActiveSectionProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const nick = useOwnNick();
  const root = sectionOf(pathname, nick)?.key ?? null;
  const last = useRef<NavKey | null>(root);

  useEffect(
    function rememberRootSection() {
      if (root) last.current = root;
    },
    [root],
  );

  return <LastSectionContext.Provider value={last}>{children}</LastSectionContext.Provider>;
}

ActiveSectionProvider.displayName = "ActiveSectionProvider";

/**
 * The section to mark as current: the root section, the remembered root on a
 * nested screen, or the route's own fallback on a cold start. `undefined` means
 * that no bottom tab is selected.
 */
export function useActiveSection(): NavKey | undefined {
  const pathname = usePathname();
  const nick = useOwnNick();
  const last = useContext(LastSectionContext);

  // «Уведомления» live in the side menu only: on compact and medium no tab is
  // selected, even when the visitor opened them from a tab (D-50).
  if (isNotificationsPath(pathname)) return undefined;

  const root = sectionOf(pathname, nick);
  if (root) return root.key;

  return last?.current ?? sectionForNestedPath(pathname, nick);
}
