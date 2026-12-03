import { describe, expect, it } from "vitest";
import {
  COMMUNITY_SECTIONS,
  communityNavItems,
  communitySectionOf,
  type CommunitySectionKey,
} from "./sections";

/** The catalog labels as the section row shows them. */
const LABELS: Record<CommunitySectionKey, string> = {
  friends: "Друзья",
  following: "Я подписан",
  followers: "Мои подписчики",
  requests: "Запросы",
  search: "Поиск",
};

function label(key: CommunitySectionKey): string {
  return LABELS[key];
}

describe("адреса раздела «Сообщество» (D-68, D-81)", () => {
  it("держит пять страниц в порядке спеки, каждая со своим адресом", () => {
    expect(COMMUNITY_SECTIONS).toEqual([
      { key: "friends", href: "/community/friends", label: "friends" },
      { key: "following", href: "/community/following", label: "following" },
      { key: "followers", href: "/community/followers", label: "followers" },
      { key: "requests", href: "/community/requests", label: "requests" },
      { key: "search", href: "/community/search", label: "search" },
    ]);
  });

  it("узнаёт страницу по адресу, в том числе с косой чертой на конце", () => {
    expect(communitySectionOf("/community/friends")).toBe("friends");
    expect(communitySectionOf("/community/following")).toBe("following");
    expect(communitySectionOf("/community/followers")).toBe("followers");
    expect(communitySectionOf("/community/requests")).toBe("requests");
    expect(communitySectionOf("/community/search")).toBe("search");
    expect(communitySectionOf("/community/search/")).toBe("search");
  });

  it("«Найти знакомых» — подстраница «Поиска» и подсвечивает его", () => {
    expect(communitySectionOf("/community/contacts")).toBe("search");
    expect(communitySectionOf("/community/contacts/")).toBe("search");
  });

  it("чужой адрес не относится к разделу", () => {
    expect(communitySectionOf("/community")).toBeUndefined();
    expect(communitySectionOf("/community/friends/extra")).toBeUndefined();
    expect(communitySectionOf("/friends")).toBeUndefined();
  });
});

describe("пункты NavTabs со счётчиками", () => {
  it("ставит подпись и счётчик каждого известного списка", () => {
    const items = communityNavItems(label, {
      friends: 3,
      following: 1,
      followers: 0,
      requests: 2,
    });

    expect(items.map((item) => [item.key, item.label, item.count])).toEqual([
      ["friends", "Друзья", 3],
      ["following", "Я подписан", 1],
      ["followers", "Мои подписчики", 0],
      ["requests", "Запросы", 2],
      ["search", "Поиск", undefined],
    ]);
  });

  it("неизвестный счётчик не выдаёт за ноль: пункт остаётся без числа", () => {
    const items = communityNavItems(label);

    expect(items.map((item) => item.count)).toEqual([undefined, undefined, undefined, undefined, undefined]);
  });

  it("у «Поиска» числа нет, даже если экран передал счётчики", () => {
    const items = communityNavItems(label, { friends: 4, requests: 4 });

    expect(items[4]).toEqual({
      key: "search",
      href: "/community/search",
      label: "Поиск",
      count: undefined,
    });
  });
});
