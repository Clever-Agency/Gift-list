// @vitest-environment happy-dom
import { getMessages } from "@gift-list/contracts";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { IntlProvider } from "use-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CollectionRoute from "../../app/(app)/collections/[id]";
import { controlByText, settle } from "@/test/dom";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mocks = vi.hoisted(function makeMocks() {
  return {
    state: "ready" as "ready" | "anonymous",
    replace: vi.fn(),
    push: vi.fn(),
    navigate: vi.fn(),
    signOut: vi.fn(),
    fetchCollection: vi.fn(),
    params: { id: "c1" } as Record<string, string | undefined>,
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
                user: { id: "u1", name: "Мария", nick: "maria", timeZone: "UTC" },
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
    useLocalSearchParams: function params() { return mocks.params; },
    // The 404 page draws `NavLink`; the router's `Link` hands `href` to its child.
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

vi.mock("@/api/collections", function api() {
  return { fetchCollection: mocks.fetchCollection };
});

const collection = {
  id: "c1",
  title: "Для рыбалки",
  description: "Идеи для тех, кто любит воду",
  coverImageUrl: null,
  itemCount: 2,
  items: [
    {
      id: "i1",
      title: "Термос",
      description: "Держит тепло сутки",
      linkUrl: "https://shop.example/termos",
      imageUrl: "https://cdn.example.com/termos.jpg",
    },
    {
      id: "i2",
      title: "Складной нож",
      description: null,
      linkUrl: null,
      imageUrl: null,
    },
  ],
};

let root: Root;
let container: HTMLElement;

async function mount() {
  await act(async function render() {
    root.render(
      <IntlProvider locale="ru" messages={getMessages("ru")} timeZone="UTC">
        <CollectionRoute />
      </IntlProvider>,
    );
  });
  await settle(10);
}

function cardLink(itemId: string): HTMLAnchorElement | null {
  return container.querySelector<HTMLAnchorElement>(
    `[data-testid="collection-item-${itemId}"] [role="link"]`,
  );
}

function heart(itemId: string): HTMLAnchorElement | null {
  return container.querySelector<HTMLAnchorElement>(`[data-testid="collection-heart-${itemId}"]`);
}

beforeEach(function reset() {
  vi.clearAllMocks();
  mocks.state = "ready";
  mocks.params = { id: "c1" };
  mocks.signOut.mockResolvedValue({ ok: true });
  mocks.fetchCollection.mockResolvedValue({ ok: true, collection });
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

describe("Подборка", () => {
  it("аноним уходит на вход и возвращается на свою подборку", async function anonymousGate() {
    mocks.state = "anonymous";
    await mount();

    expect(mocks.replace).toHaveBeenCalledWith({
      pathname: "/login",
      params: { next: "/collections/c1" },
    });
    expect(mocks.fetchCollection).not.toHaveBeenCalled();
  });

  it("сетка карточек: фото, две строки текста и ссылка на страницу идеи", async function detail() {
    await mount();

    expect(mocks.fetchCollection).toHaveBeenCalledWith("c1");
    expect(container.textContent).toContain("Для рыбалки");
    expect(container.textContent).toContain("Идеи для тех, кто любит воду");

    const grid = container.querySelector('[data-testid="collection-items"]');
    expect(grid?.getAttribute("role")).toBe("list");
    expect(grid?.getAttribute("aria-label")).toBe("Идеи подборки");
    expect(grid?.querySelectorAll('[role="listitem"]')).toHaveLength(2);

    // The whole card is the link to the idea page, named by its visible text.
    const first = cardLink("i1");
    expect(first).not.toBeNull();
    expect(first?.getAttribute("href")).toBe("/collections/c1/items/i1");
    expect(first?.getAttribute("aria-label")).toBe("Термос, Держит тепло сутки");
    expect(first?.textContent).toContain("Термос");
    expect(first?.textContent).toContain("Держит тепло сутки");
    // The picture is on the card; the store link and the full note are not.
    const image = container.querySelector<HTMLImageElement>(
      '[data-testid="collection-item-i1-image"]',
    );
    expect(image?.getAttribute("src")).toBe("https://cdn.example.com/termos.jpg");
    expect(container.querySelector('a[href="https://shop.example/termos"]')).toBeNull();

    // No photo — the v8 stand-in of the plate, no image element.
    expect(
      container.querySelector('[data-testid="collection-item-i2-image"]'),
    ).toBeNull();
    expect(
      container.querySelector('[data-testid="collection-item-i2-photo"] svg'),
    ).not.toBeNull();
  });

  it("сердечко на фото ведёт в форму нового желания и не вложено в карточку", async function hearts() {
    await mount();

    const first = heart("i1");
    expect(first).not.toBeNull();
    expect(first?.getAttribute("href")).toBe(
      "/gifts/new?from=collection-item:i1&collectionId=c1",
    );
    expect(first?.getAttribute("aria-label")).toBe("Добавить в мой вишлист");
    expect(heart("i2")?.getAttribute("href")).toBe(
      "/gifts/new?from=collection-item:i2&collectionId=c1",
    );

    // The heart is a sibling of the card target inside the one list item.
    const card = container.querySelector('[data-testid="collection-item-i1"]');
    expect(card?.contains(first as Node)).toBe(false);
    expect(first?.closest('[role="listitem"]')).not.toBeNull();

    // D-75: there is no «Добавить в мой вишлист» button and no «Добавлено» state.
    expect(container.querySelector('[data-testid^="collection-add-"]')).toBeNull();
    expect(container.textContent).not.toContain("Добавлено");
  });

  it("карточка открывает идею в приложении, изменённый клик остаётся браузеру", async function cardPress() {
    await mount();

    await act(async function pressCard() {
      cardLink("i1")?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(mocks.navigate).toHaveBeenCalledWith("/collections/c1/items/i1");

    mocks.navigate.mockClear();
    await act(async function pressWithCtrl() {
      cardLink("i1")?.dispatchEvent(
        new MouseEvent("click", { bubbles: true, ctrlKey: true }),
      );
    });
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it("сердечко открывает предзаполненную форму, а не карточку", async function heartPress() {
    await mount();

    await act(async function pressHeart() {
      heart("i1")?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(mocks.navigate).toHaveBeenCalledWith(
      "/gifts/new?from=collection-item:i1&collectionId=c1",
    );
    expect(mocks.navigate).toHaveBeenCalledTimes(1);
  });

  it("неопубликованная или чужая подборка — общая страница «не найдено»", async function missing() {
    mocks.fetchCollection.mockResolvedValue({ ok: true, access: "not_found" });
    await mount();

    expect(container.textContent).toContain("Страница не найдена");
    expect(container.querySelector('[data-testid="collection-items"]')).toBeNull();
    expect(container.querySelector('[data-testid^="collection-heart-"]')).toBeNull();
  });

  it("ошибка чтения даёт «Повторить», повтор читает снова", async function retry() {
    mocks.fetchCollection
      .mockResolvedValueOnce({ ok: false, network: true })
      .mockResolvedValueOnce({ ok: true, collection });
    await mount();

    expect(container.textContent).toContain("Не получилось загрузить. Проверьте сеть.");
    const retry = controlByText("Повторить");
    expect(retry).toBeDefined();
    await act(async function pressRetry() {
      retry?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle(10);

    expect(mocks.fetchCollection).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain("Термос");
  });
});
