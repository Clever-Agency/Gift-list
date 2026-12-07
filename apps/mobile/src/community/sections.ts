import type { NavTabItem } from "@gift-list/ui";

/**
 * `EXPERIENCE.md` → «Сообщество» (D-68, D-81): the five pages of the section,
 * each with its own address. The row above a page is `NavTabs` — links, not
 * tabs — so «назад», a bookmark and a link from a letter all reach the same
 * page. «Поиск» is the fifth link; `/community/contacts` is its subpage and
 * marks «Поиск» as the current section.
 */
export type CommunitySectionKey = "friends" | "following" | "followers" | "requests" | "search";

/** The counters of the section row: the four lists, never the search. */
export type CommunityCounts = Partial<
  Record<"friends" | "following" | "followers" | "requests", number>
>;

export type CommunitySection = {
  key: CommunitySectionKey;
  /** The one address of the page. */
  href: string;
  /** The key of the label in the `app.community` catalog. */
  label: CommunitySectionKey;
};

/** The five pages in the order of `EXPERIENCE.md`, never sorted by count. */
export const COMMUNITY_SECTIONS: readonly CommunitySection[] = [
  { key: "friends", href: "/community/friends", label: "friends" },
  { key: "following", href: "/community/following", label: "following" },
  { key: "followers", href: "/community/followers", label: "followers" },
  { key: "requests", href: "/community/requests", label: "requests" },
  { key: "search", href: "/community/search", label: "search" },
];

/** The section a path of the section belongs to; an unknown path answers nothing. */
export function communitySectionOf(pathname: string): CommunitySectionKey | undefined {
  const path = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  // «Найти знакомых» is a subpage of «Поиск»: it keeps that link current.
  if (path === "/community/contacts" || path.startsWith("/community/contacts/")) {
    return "search";
  }
  return COMMUNITY_SECTIONS.find(function sameAddress(section) {
    return section.href === path;
  })?.key;
}

/**
 * The items of `NavTabs`: the label of each page and its count. A count the
 * screen does not know yet is `undefined` and draws nothing — an unknown number
 * is never shown as zero. «Поиск» has no count at all.
 */
export function communityNavItems(
  label: (key: CommunitySectionKey) => string,
  counts: CommunityCounts = {},
): NavTabItem[] {
  return COMMUNITY_SECTIONS.map(function toNavItem(section) {
    return {
      key: section.key,
      href: section.href,
      label: label(section.label),
      count: section.key === "search" ? undefined : counts[section.key],
    };
  });
}
