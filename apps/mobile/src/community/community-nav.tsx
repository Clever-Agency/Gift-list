import { NavTabs, type NavTabItem } from "@gift-list/ui";
import { router } from "expo-router";
import { Platform } from "react-native";
import { useTranslations } from "use-intl";
import { pressLink } from "@/navigation/link-press";
import { communityNavItems, type CommunityCounts, type CommunitySectionKey } from "./sections";

export type CommunityNavProps = {
  /** The page whose link is filled and carries `aria-current="page"`. */
  active: CommunitySectionKey;
  /** The known counters; a missing one shows no `(N)`. */
  counts?: CommunityCounts;
  testID?: string;
};

/**
 * `DESIGN.md` → NavTabs and `EXPERIENCE.md` → «Сообщество» (D-68): the row of
 * section links above every `/community/*` page — «Друзья (N) · Я подписан (N) ·
 * Мои подписчики (N) · Запросы (N) · Поиск». The current page is marked by the
 * fill and `aria-current`, never by a bottom bar.
 *
 * The component draws only the row: the screen owns the route and passes the
 * page it shows and the counters it has read. On the web a plain left click goes
 * through the router without reloading the SPA (`pressLink`), while Ctrl/Cmd and
 * the middle button stay with the browser; the phone navigates from the press.
 */
export function CommunityNav({ active, counts, testID = "community-nav" }: CommunityNavProps) {
  const t = useTranslations("app.community");

  function select(item: NavTabItem, event?: unknown) {
    if (Platform.OS === "web") {
      pressLink(item.href)(event);
      return;
    }
    router.navigate(item.href);
  }

  return (
    <NavTabs
      label={t("navLabel")}
      items={communityNavItems(t, counts)}
      activeKey={active}
      onSelect={select}
      testID={testID}
    />
  );
}

CommunityNav.displayName = "CommunityNav";
