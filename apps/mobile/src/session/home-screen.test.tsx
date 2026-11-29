// @vitest-environment happy-dom
import { getMessages } from "@gift-list/contracts";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { IntlProvider } from "use-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HomeRoute from "../../app/(app)/(tabs)/index";
import { controlByText, settle } from "@/test/dom";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mocks = vi.hoisted(function makeMocks() {
  return {
    state: "ready" as "ready" | "anonymous",
    replace: vi.fn(),
    push: vi.fn(),
    navigate: vi.fn(),
    signOut: vi.fn(),
    fetchCollections: vi.fn(),
    fetchCollection: vi.fn(),
  };
});

vi.mock("@/session/auth-context", function authModule() {
  return {
    useAuth: function useAuth() {
      return {
        state:
          mocks.state === "ready"
            ? {
                status: "ready",
                user: {
                  id: "u1",
                  name: "Мария Петрова",
                  nick: "maria",
                  timeZone: "UTC",
                },
              }
            : { status: "anonymous" },
        signOut: mocks.signOut,
        retry: vi.fn(),
      };
    },
  };
});

vi.mock("expo-router", async function routerModule() {
  const { createElement, cloneElement } = await import("react");
  return {
    router: { replace: mocks.replace, push: mocks.push, navigate: mocks.navigate },
    Stack: { Screen: function TestScreen() { return null; } },
    useLocalSearchParams: function params() { return {}; },
    // The «Все подборки» link is a `NavLink`: the router's `Link` hands `href`
    // to its only child and draws nothing of its own.
    Link: function Link({
      href,
      asChild,
      children,
    }: {
      href: string;
      asChild?: boolean;
      children: React.ReactElement<Record<string, unknown>>;
    }) {
      if (!asChild) return createElement("a", { href }, children);
      return cloneElement(children, { href });
    },
  };
});

vi.mock("react-native-safe-area-context", async function safeArea() {
  const { createElement } = await import("react");
  return {
    SafeAreaView: function TestSafeArea({ children }: { children?: React.ReactNode }) {
      return createElement("div", null, children);
    },
    useSafeAreaInsets: function noInsets() {
      return { top: 0, right: 0, bottom: 0, left: 0 };
    },
  };
});

vi.mock("expo-linking", function linking() {
  return { openURL: vi.fn() };
});

// D-84 п. 18: the web grid is a CSS grid, so a card fills its cell (`"100%"`).
vi.mock("@/ui/use-card-grid", function cardGrid() {
  return {
    useCardGrid: function useCardGrid() {
      return { cardWidth: "100%" };
    },
  };
});

vi.mock("@/api/collections", function api() {
  return {
    fetchCollections: mocks.fetchCollections,
    fetchCollection: mocks.fetchCollection,
  };
});

function collectionSummary(id: string, itemCount = 2) {
  return {
    id,
    title: `Подборка ${id}`,
    description: null,
    coverImageUrl: null,
    itemCount,
  };
}

function collectionDetail(id: string, titles: string[]) {
  return {
    id,
    title: `Подборка ${id}`,
    description: null,
    coverImageUrl: null,
    itemCount: titles.length,
    items: titles.map(function idea(title) {
      return {
        id: `${id}-${title}`,
        title,
        description: null,
        linkUrl: null,
        imageUrl: null,
      };
    }),
  };
}

const collections = [
  collectionSummary("c1", 12),
  collectionSummary("c2", 12),
  collectionSummary("c3", 12),
  collectionSummary("c4", 12),
  collectionSummary("c5", 12),
  collectionSummary("c6", 12),
  collectionSummary("c7", 12),
  collectionSummary("c8", 12),
];

const details: Record<string, ReturnType<typeof collectionDetail>> = {
  c1: collectionDetail("c1", ["Термос", "Плед", "Свеча"]),
  c2: collectionDetail("c2", ["Наушники", "Книга"]),
  c3: collectionDetail("c3", ["Ваза", "Кружка"]),
};

let root: Root;
let container: HTMLElement;

async function mount() {
  await act(async function render() {
    root.render(
      <IntlProvider locale="ru" messages={getMessages("ru")} timeZone="UTC">
        <HomeRoute />
      </IntlProvider>,
    );
  });
  await settle(10);
}

function byTestID(id: string): HTMLElement | null {
  return container.querySelector<HTMLElement>(`[data-testid="${id}"]`);
}

beforeEach(function reset() {
  vi.clearAllMocks();
  mocks.state = "ready";
  mocks.signOut.mockResolvedValue({ ok: true });
  mocks.fetchCollections.mockResolvedValue({ ok: true, collections });
  mocks.fetchCollection.mockImplementation(function readCollection(id: string) {
    return Promise.resolve({ ok: true, collection: details[id] });
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async function remove() {
  await act(async function unmount() {
    root.unmount();
  });
  container.remove();
});

describe("Главная", () => {
  it("аноним уходит на вход и возвращается на главную", async function anonymousGate() {
    mocks.state = "anonymous";
    await mount();

    expect(mocks.replace).toHaveBeenCalledWith({
      pathname: "/login",
      params: { next: "/" },
    });
    expect(mocks.fetchCollections).not.toHaveBeenCalled();
  });

  it("приветствует по имени и держит колокольчик в шапке", async function greeting() {
    await mount();

    expect(byTestID("home-greeting")?.textContent).toBe("Привет, Мария");
    expect(byTestID("home-header")).not.toBeNull();
    expect(byTestID("home-page")).not.toBeNull();
  });

  it("показывает шесть подборок и ссылку «Все подборки»", async function collectionsPreview() {
    await mount();

    const list = byTestID("home-collections");
    expect(list?.getAttribute("role")).toBe("list");
    expect(list?.querySelectorAll('[role="listitem"]')).toHaveLength(6);
    expect(byTestID("home-collection-c6")).not.toBeNull();
    expect(byTestID("home-collection-c7")).toBeNull();
    expect(container.textContent).toContain("Подборка c1");
    expect(container.textContent).toContain("12 идей");

    const all = container.querySelector<HTMLAnchorElement>('a[href="/collections"]');
    expect(all?.textContent).toBe("Все подборки");
  });

  it("берёт идеи из трёх самых новых подборок, по две с каждой", async function ideaFeed() {
    await mount();

    expect(mocks.fetchCollection).toHaveBeenCalledTimes(3);
    expect(mocks.fetchCollection).toHaveBeenNthCalledWith(1, "c1");
    expect(mocks.fetchCollection).toHaveBeenNthCalledWith(2, "c2");
    expect(mocks.fetchCollection).toHaveBeenNthCalledWith(3, "c3");

    const ideas = byTestID("home-ideas");
    expect(ideas?.getAttribute("role")).toBe("list");
    expect(ideas?.querySelectorAll('[role="listitem"]')).toHaveLength(6);
    expect(container.textContent).toContain("Термос");
    expect(container.textContent).toContain("Плед");
    // Only the first two ideas of a collection enter the feed.
    expect(container.textContent).not.toContain("Свеча");
    expect(container.textContent).toContain("Наушники");
    expect(container.textContent).toContain("Ваза");
  });

  it("идея открывает свою страницу, сердечко — заполненную форму", async function ideaTargets() {
    await mount();

    const card = container.querySelector<HTMLAnchorElement>(
      '[data-testid="home-idea-c1-Термос"] [role="link"]',
    );
    expect(card?.getAttribute("href")).toBe(
      `/collections/c1/items/${encodeURIComponent("c1-Термос")}`,
    );

    const heart = container.querySelector<HTMLAnchorElement>(
      '[data-testid="home-idea-heart-c1-Термос"]',
    );
    expect(heart?.getAttribute("href")).toBe(
      "/gifts/new?from=collection-item:c1-%D0%A2%D0%B5%D1%80%D0%BC%D0%BE%D1%81&collectionId=c1",
    );

    await act(async function pressCard() {
      card?.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }));
    });

    expect(mocks.navigate).toHaveBeenCalledWith(
      `/collections/c1/items/${encodeURIComponent("c1-Термос")}`,
    );
  });

  it("недоступная или опустевшая подборка сокращает ленту идей, а не ломает страницу", async function partialFeed() {
    mocks.fetchCollection.mockImplementation(function readCollection(id: string) {
      if (id === "c1") return Promise.resolve({ ok: true, collection: details.c1 });
      if (id === "c2") return Promise.resolve({ ok: false, network: true });
      return Promise.resolve({ ok: true, access: "not_found" });
    });

    await mount();

    expect(byTestID("home-collections")?.querySelectorAll('[role="listitem"]')).toHaveLength(6);
    expect(byTestID("home-ideas")?.querySelectorAll('[role="listitem"]')).toHaveLength(2);
    expect(container.textContent).toContain("Термос");
    expect(container.textContent).not.toContain("Наушники");
  });

  it("пустой каталог оставляет только приветствие, без пустых блоков", async function greetingOnly() {
    mocks.fetchCollections.mockResolvedValue({ ok: true, collections: [] });
    await mount();

    expect(byTestID("home-greeting")).not.toBeNull();
    expect(byTestID("home-collections")).toBeNull();
    expect(byTestID("home-ideas")).toBeNull();
    expect(container.querySelector('a[href="/collections"]')).toBeNull();
    expect(container.textContent).not.toContain("Идеи для вас");
  });

  it("обрыв сети показывает ошибку и «Повторить» читает снова", async function retry() {
    mocks.fetchCollections
      .mockResolvedValueOnce({ ok: false, network: true })
      .mockResolvedValueOnce({ ok: true, collections });
    await mount();

    expect(container.textContent).toContain("Не получилось загрузить. Проверьте сеть.");

    const retry = controlByText("Повторить");
    expect(retry).toBeDefined();
    await act(async function pressRetry() {
      retry?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle(10);

    expect(mocks.fetchCollections).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain("Подборка c1");
  });
});
