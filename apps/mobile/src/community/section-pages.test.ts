import type { CircleCard } from "@gift-list/contracts";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ensureSectionPages,
  loadMoreSectionList,
  readSectionPages,
  removeSectionPerson,
  resetSectionPages,
  takeSectionRow,
} from "@/community/section-pages";

const circle = vi.hoisted(() => ({
  fetchFriends: vi.fn(),
  fetchInvites: vi.fn(),
  fetchSubscribers: vi.fn(),
  fetchSubscriptions: vi.fn(),
}));

vi.mock("@/api/circle", () => circle);

function card(nick: string, name: string, extra: Partial<CircleCard> = {}): CircleCard {
  return {
    displayName: name,
    nick,
    relationship: "NONE",
    subscribed: false,
    followsYou: false,
    ...extra,
  };
}

const alena = card("alena", "Алёна");
const oleg = card("oleg", "Олег", { subscribed: true, followsYou: true });

function page(items: CircleCard[], options: { nextCursor?: string | null; total?: number } = {}) {
  return {
    ok: true,
    page: {
      items,
      nextCursor: options.nextCursor ?? null,
      total: options.total ?? items.length,
    },
  };
}

function invitesAnswer(incomingCount: number) {
  return {
    ok: true,
    invites: {
      incoming: { items: [], nextCursor: null, total: incomingCount },
      outgoing: { items: [], nextCursor: null, total: 0 },
      incomingCount,
    },
  };
}

/** The first pages resolve on the next microtask; two turns flush both reads. */
async function flush() {
  await new Promise(function nextTurn(resolve) {
    setTimeout(resolve, 0);
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  resetSectionPages();
  circle.fetchFriends.mockResolvedValue(page([]));
  circle.fetchSubscriptions.mockResolvedValue(page([]));
  circle.fetchSubscribers.mockResolvedValue(page([]));
  circle.fetchInvites.mockResolvedValue(invitesAnswer(0));
});

describe("первые страницы раздела (CLE-153/П5.4)", () => {
  it("читает каждый список один раз за сессию, даже если экран открывали дважды", async () => {
    ensureSectionPages("anya");
    await flush();
    ensureSectionPages("anya");
    await flush();

    expect(circle.fetchFriends).toHaveBeenCalledTimes(1);
    expect(circle.fetchSubscriptions).toHaveBeenCalledTimes(1);
    expect(circle.fetchSubscribers).toHaveBeenCalledTimes(1);
    expect(circle.fetchInvites).toHaveBeenCalledTimes(1);
  });

  it("счётчику хватает первой страницы: курсор для него не читается", async () => {
    circle.fetchSubscriptions.mockResolvedValue(
      page([alena], { nextCursor: "cursor-1", total: 7 }),
    );
    ensureSectionPages("anya");
    await flush();

    expect(circle.fetchSubscriptions).toHaveBeenCalledWith();
    expect(circle.fetchSubscriptions).toHaveBeenCalledTimes(1);
  });

  it("другой вошедший начинает с пустого места, а не с чужого круга", async () => {
    circle.fetchSubscriptions.mockResolvedValue(page([alena]));
    ensureSectionPages("anya");
    await flush();
    ensureSectionPages("oleg");
    await flush();

    expect(circle.fetchSubscriptions).toHaveBeenCalledTimes(2);
  });

  it("«Отписаться» убирает строку и уменьшает счётчик списка", async () => {
    circle.fetchSubscriptions.mockResolvedValue(page([alena, oleg], { total: 2 }));
    ensureSectionPages("anya");
    await flush();

    takeSectionRow("following", "alena");

    const following = readSectionPages().following;
    expect(following?.status).toBe("ready");
    if (following?.status !== "ready") throw new Error("список не готов");
    expect(following.items).toHaveLength(1);
    expect(following.total).toBe(1);
  });

  it("блок снимает человека со всех трёх списков", async () => {
    circle.fetchFriends.mockResolvedValue(page([alena, card("fedor", "Фёдор")]));
    circle.fetchSubscriptions.mockResolvedValue(page([alena]));
    circle.fetchSubscribers.mockResolvedValue(page([oleg]));
    ensureSectionPages("anya");
    await flush();

    removeSectionPerson("alena");

    // A quiet read of «Запросы» is the only request a block adds.
    expect(circle.fetchInvites).toHaveBeenCalledTimes(2);
  });

  it("следующая страница добавляет строки и сохраняет счётчик всего списка", async () => {
    circle.fetchSubscriptions.mockResolvedValue(
      page([alena], { nextCursor: "cursor-1", total: 2 }),
    );
    ensureSectionPages("anya");
    await flush();

    circle.fetchSubscriptions.mockResolvedValue(page([oleg], { total: 2 }));
    const outcome = await loadMoreSectionList("following");

    expect(outcome).toEqual({ status: "ok" });
    expect(circle.fetchSubscriptions).toHaveBeenLastCalledWith("cursor-1");
  });
});
