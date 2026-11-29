// @vitest-environment happy-dom
import { getMessages } from "@gift-list/contracts";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { IntlProvider } from "use-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CollectionItemRoute from "../../app/(app)/collections/[id]/items/[itemId]";
import { controlByText, settle } from "@/test/dom";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mocks = vi.hoisted(function makeMocks() {
  return {
    state: "ready" as "ready" | "anonymous",
    replace: vi.fn(),
    push: vi.fn(),
    navigate: vi.fn(),
    signOut: vi.fn(),
    fetchCollectionItem: vi.fn(),
    params: { id: "c1", itemId: "i1" } as Record<string, string | undefined>,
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
  return { fetchCollectionItem: mocks.fetchCollectionItem };
});

const item = {
  id: "i1",
  collectionId: "c1",
  title: "Термос",
  description:
    "Держит тепло сутки, крышка становится кружкой, а корпус не скользит в мокрых руках.",
  linkUrl: "https://shop.example/termos",
  imageUrl: "https://cdn.example.com/termos.jpg",
  priceAmount: null,
  priceCurrency: null,
  tags: [],
};

let root: Root;
let container: HTMLElement;

async function mount() {
  await act(async function render() {
    root.render(
      <IntlProvider locale="ru" messages={getMessages("ru")} timeZone="UTC">
        <CollectionItemRoute />
      </IntlProvider>,
    );
  });
  await settle(10);
}

beforeEach(function reset() {
  vi.clearAllMocks();
  mocks.state = "ready";
  mocks.params = { id: "c1", itemId: "i1" };
  mocks.signOut.mockResolvedValue({ ok: true });
  mocks.fetchCollectionItem.mockResolvedValue({ ok: true, item });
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

describe("Страница идеи подборки (Story 3.6, D-75)", () => {
  it("аноним уходит на вход и возвращается на страницу идеи", async function anonymousGate() {
    mocks.state = "anonymous";
    await mount();

    expect(mocks.replace).toHaveBeenCalledWith({
      pathname: "/login",
      params: { next: "/collections/c1/items/i1" },
    });
    expect(mocks.fetchCollectionItem).not.toHaveBeenCalled();
  });

  it("показывает фото, название, полное описание, ссылку и «Назад к подборке»", async function page() {
    await mount();

    expect(mocks.fetchCollectionItem).toHaveBeenCalledWith("c1", "i1");
    expect(container.textContent).toContain("Термос");
    expect(container.textContent).toContain(item.description);

    const photo = container.querySelector('[data-testid="idea-photo"] img');
    expect(photo?.getAttribute("src")).toBe(item.imageUrl);

    const link = container.querySelector('a[href="https://shop.example/termos"]');
    expect(link).not.toBeNull();

    const back = container.querySelector('a[href="/collections/c1"]');
    expect(back?.textContent).toContain("Назад к подборке");

    // D-75: кнопки «Добавить в мой вишлист» и состояния «Добавлено» больше нет.
    expect(controlByText("Добавить в мой вишлист", container)).toBeUndefined();
    expect(container.textContent).not.toContain("Добавлено");
  });

  it("сердечко над фото ведёт в форму с источником идеи", async function heart() {
    await mount();

    const heart = container.querySelector<HTMLAnchorElement>(
      '[data-testid="idea-heart"]',
    );
    expect(heart?.getAttribute("href")).toBe(
      "/gifts/new?from=collection-item:i1&collectionId=c1",
    );
    expect(heart?.getAttribute("aria-label")).toBe("Добавить в мой вишлист");

    await act(async function pressHeart() {
      heart?.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }));
    });
    await settle(10);

    expect(mocks.navigate).toHaveBeenCalledWith(
      "/gifts/new?from=collection-item:i1&collectionId=c1",
    );
  });

  it("без фото показывает фото-заглушку, а не картинку", async function placeholder() {
    mocks.fetchCollectionItem.mockResolvedValue({
      ok: true,
      item: { ...item, imageUrl: null },
    });
    await mount();

    expect(container.textContent).toContain("Термос");
    expect(container.querySelector('[data-testid="idea-photo"] img')).toBeNull();
    expect(container.querySelector('[data-testid="idea-photo"]')).not.toBeNull();
  });

  it("неопубликованная идея или черновик — общая страница «не найдено»", async function missing() {
    mocks.fetchCollectionItem.mockResolvedValue({ ok: true, access: "not_found" });
    await mount();

    expect(container.textContent).toContain("Страница не найдена");
    expect(container.querySelector('[data-testid="idea-heart"]')).toBeNull();
  });

  it("без второго сегмента адреса страница «не найдено», запроса нет", async function noItemId() {
    mocks.params = { id: "c1" };
    await mount();

    expect(mocks.fetchCollectionItem).not.toHaveBeenCalled();
    expect(container.textContent).toContain("Страница не найдена");
  });

  it("ошибка чтения даёт «Повторить», повтор читает снова", async function retry() {
    mocks.fetchCollectionItem
      .mockResolvedValueOnce({ ok: false, network: true })
      .mockResolvedValueOnce({ ok: true, item });
    await mount();

    expect(container.textContent).toContain("Не получилось загрузить. Проверьте сеть.");
    const retry = controlByText("Повторить", container);
    expect(retry).toBeDefined();
    await act(async function pressRetry() {
      retry?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle(10);

    expect(mocks.fetchCollectionItem).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain("Термос");
  });
});
