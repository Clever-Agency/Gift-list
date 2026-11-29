import { NavItem, TabBar } from "@gift-list/ui";
import { router } from "expo-router";
import { Platform } from "react-native";
import { useTranslations } from "use-intl";
import { useActiveSection } from "./active-section";
import { pressLink } from "./link-press";
import { useOwnNick } from "./own-nick";
import { NAV_SECTIONS, navHref } from "./tab-items";

export type AppTabBarProps = {
  /**
   * Incoming friend requests for the badge of «Сообщество»; `null` and `0` draw no
   * badge. The count comes from `useInviteBadge()` in the app frame.
   */
  requestsCount?: number | null;
  testID?: string;
};

/**
 * `DESIGN.md` → Навигация приложения (D-69): the bottom bar of compact and
 * medium, on every signed-in screen (D-50, AD-30). The five sections are **icons
 * only** — the name stays with the screen reader through `aria-label` — and the
 * current one is a `muted` fill with the `primary` glyph; there is no bottom
 * strip. The selected section comes from the path (`useActiveSection`), not from
 * `TabTrigger`: the bar lives above the whole `(app)` stack, outside the tabs
 * navigator, where a `TabTrigger` does not work.
 *
 * The browser item is a real `<a href>` and a plain left click goes through the
 * router (`pressLink`), while a modified click still opens a new tab; the phone
 * navigates from the press. The routes themselves stay in the tabs navigator
 * (`(tabs)/_layout.tsx`), so its per-route state and `backBehavior` are untouched.
 */
export function AppTabBar({ requestsCount, testID = "app-tab-bar" }: AppTabBarProps) {
  const nav = useTranslations("app.nav");
  const active = useActiveSection();
  const nick = useOwnNick();
  const count =
    typeof requestsCount === "number" && requestsCount > 0 ? requestsCount : undefined;
  const communityLabel = count === undefined ? undefined : nav("communityBadge", { count });

  function openSection(href: string) {
    router.navigate(href);
  }

  return (
    <TabBar label={nav("sections")} testID={testID}>
      {NAV_SECTIONS.map(function renderSection(section) {
        const href = navHref(section, nick);
        const secondary = section.badge ? communityLabel : undefined;

        return (
          <NavItem
            key={section.key}
            label={nav(section.label)}
            secondary={secondary}
            icon={<section.Icon />}
            badge={section.badge ? count : undefined}
            selected={active === section.key}
            href={href}
            onPress={
              Platform.OS === "web"
                ? pressLink(href)
                : function open() {
                    openSection(href);
                  }
            }
            testID={`tab-${section.key}`}
          />
        );
      })}
    </TabBar>
  );
}

AppTabBar.displayName = "AppTabBar";
