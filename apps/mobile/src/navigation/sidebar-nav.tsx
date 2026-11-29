import {
  Avatar,
  Bell,
  focusRing,
  NavItem,
  Sidebar,
  Text,
  useHoverTransition,
  View,
  YStack,
} from "@gift-list/ui";
import { router, usePathname } from "expo-router";
import { Platform } from "react-native";
import { useTranslations } from "use-intl";
import { getBrandName } from "@/config/env";
import { useAuth } from "@/session/auth-context";
import { isNotificationsPath, useActiveSection } from "@/navigation/active-section";
import { pressLink } from "@/navigation/link-press";
import { useNotificationBadge } from "@/navigation/notification-badge";
import { useOwnNick } from "@/navigation/own-nick";
import { NAV_SECTIONS, navHref } from "@/navigation/tab-items";

type SidebarUserCardProps = {
  name: string;
  nick: string;
  testID?: string;
};

const USER_CARD_FRAME = {
  flexDirection: "row",
  alignItems: "center",
  gap: "$3",
  minHeight: "$touch-target",
  paddingHorizontal: 12,
  paddingVertical: 8,
  borderRadius: "$md",
  // `$muted`, not the page `$background`: on the page the latter is invisible
  // (CLE-129).
  backgroundColor: "transparent hover:$muted",
  cursor: "pointer",
  textDecorationLine: "none",
  ...focusRing,
} as const;

/**
 * `DESIGN.md` → Навигация приложения: the user card at the bottom of the side
 * menu — the avatar, the full name and `@ник`. It is a link to «Личные данные»
 * `/settings/personal`, where the same actions (name, nick, email, «О себе»,
 * deletion) live as a page (spec 6.2 → Open Question 4). Story 6.9 (CLE-152/П4.6)
 * moved that screen from the old `/profile` tab and left `/profile` as a
 * redirect, so the card points at the real address and makes no extra hop.
 *
 * The web half is a real `<a href>`; a plain left click goes through the router
 * (`pressLink`) so the SPA is not reloaded, while a modified click still opens
 * «Личные данные» in a new tab. The phone navigates from the press. The name is
 * not clamped, so a long one wraps instead of losing its tail.
 */
function SidebarUserCard({ name, nick, testID }: SidebarUserCardProps) {
  const transition = useHoverTransition();

  function openProfile() {
    router.navigate("/settings/personal");
  }

  const content = (
    <>
      <Avatar name={name} size="md" decorative />
      <YStack flex={1} minWidth={0}>
        <Text kind="body-strong">{name}</Text>
        <Text kind="body-sm" tone="muted">
          @{nick}
        </Text>
      </YStack>
    </>
  );

  if (Platform.OS === "web") {
    const link = {
      render: "a" as const,
      href: "/settings/personal",
      onPress: pressLink("/settings/personal"),
    };

    return (
      <View {...link} testID={testID} transition={transition} {...USER_CARD_FRAME}>
        {content}
      </View>
    );
  }

  return (
    <View role="link" onPress={openProfile} testID={testID} transition={transition} {...USER_CARD_FRAME}>
      {content}
    </View>
  );
}

SidebarUserCard.displayName = "SidebarUserCard";

export type SidebarNavProps = {
  /**
   * Incoming friend requests for the badge of «Сообщество»; `null` and `0` draw no
   * badge. The count comes from `useInviteBadge()` in the tabs layout.
   */
  requestsCount?: number | null;
  testID?: string;
};

/**
 * `DESIGN.md` → Навигация приложения (D-69): the side menu of expanded screens.
 * It repeats the five sections of the bottom bar with **icons and labels**
 * («Главная», «Мой вишлист», «Сообщество», «Брони», «Настройки»), marks the
 * current root with `aria-current`, carries the friend-request count on
 * «Сообщество» and ends with the user card leading to «Профиль».
 *
 * The component only draws the menu: `AppShell` decides when it is visible (from
 * `expanded`, 1024 px), and the screen itself stays a `NavItem` from
 * `packages/ui`. The badge count is a prop so this file does not fetch anything;
 * the tabs layout passes it from the badge provider.
 */
export function SidebarNav({ requestsCount, testID }: SidebarNavProps) {
  const t = useTranslations("app.nav");
  const notices = useTranslations("notifications");
  const notificationCount = useNotificationBadge()?.count ?? 0;
  const pathname = usePathname();
  const auth = useAuth();
  const nick = useOwnNick();
  const active = useActiveSection();

  const count =
    typeof requestsCount === "number" && requestsCount > 0 ? requestsCount : undefined;
  const communityLabel = count === undefined ? undefined : t("communityBadge", { count });

  const footer =
    auth.state.status === "ready" ? (
      <SidebarUserCard
        name={auth.state.user.name}
        nick={auth.state.user.nick}
        testID={testID ? `${testID}-user` : "sidebar-nav-user"}
      />
    ) : undefined;

  function openNotifications() {
    router.navigate("/notifications");
  }

  return (
    <Sidebar brand={getBrandName()} label={t("sections")} footer={footer} testID={testID}>
      {NAV_SECTIONS.map(function renderSection(section) {
        // AD-30: a nested screen marks the section it was opened from; a cold
        // start on such a screen falls back to the route (`useActiveSection`).
        const current = active === section.key;
        const href = navHref(section, nick);

        function openSection() {
          router.navigate(href);
        }

        return (
          <NavItem
            key={section.key}
            label={t(section.label)}
            secondary={section.badge ? communityLabel : undefined}
            icon={<section.Icon />}
            badge={section.badge ? count : undefined}
            selected={current}
            variant="side"
            href={href}
            onPress={Platform.OS === "web" ? pressLink(href) : openSection}
            testID={testID ? `${testID}-${section.key}` : `sidebar-nav-${section.key}`}
          />
        );
      })}
      {auth.state.status === "ready" ? (
        <NavItem label={notices("title")} icon={<Bell />} selected={isNotificationsPath(pathname)}
          secondary={notificationCount ? notices("unread", { count: notificationCount }) : undefined}
          badge={notificationCount} variant="side" href="/notifications"
          onPress={Platform.OS === "web" ? pressLink("/notifications") : openNotifications}
          testID="sidebar-nav-notifications"
        />
      ) : null}
    </Sidebar>
  );
}

SidebarNav.displayName = "SidebarNav";
