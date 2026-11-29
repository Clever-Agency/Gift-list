import { TabSlot, useTabsWithTriggers } from "expo-router/ui";
import type { ReactNode } from "react";
import { TABS_NAVIGATOR_OPTIONS } from "@/navigation/tab-items";

/**
 * The signed-in tabs routes. This layout draws the routes only; the visible
 * navigation of D-69 (five sections, the bar and the side menu) lives above the
 * whole `(app)` stack (`app/(app)/_layout.tsx`, AD-30), so it is on every
 * signed-in screen and does not remount on a route change.
 *
 * The tabs navigator itself stays: it keeps each route's own state and the
 * Android rule of `EXPERIENCE.md` → Навигация — `backBehavior: "firstRoute"`
 * returns to «Главная» (the first route, `/`) from the root of any tab; «Главная»
 * itself then collapses the app. `TAB_TRIGGERS` holds the routes the navigator
 * needs; the visible sections are `NAV_SECTIONS` in the same file. The legacy
 * `search`, `friends` and `profile` redirects of Story 6.9 live in the `(app)`
 * stack, not here: an old address is a regular stack screen, not a hidden tab.
 */
export default function TabsLayout() {
  const { NavigationContent } = useTabsWithTriggers(TABS_NAVIGATOR_OPTIONS);
  // The hook memoises the component, so its identity is stable across renders and
  // the tab state survives. Only the props type is narrowed to `children`; a local
  // component type would remount the tabs on every render.
  const Navigation = NavigationContent as (props: { children: ReactNode }) => ReactNode;

  return (
    <Navigation>
      <TabSlot />
    </Navigation>
  );
}

TabsLayout.displayName = "TabsLayout";
