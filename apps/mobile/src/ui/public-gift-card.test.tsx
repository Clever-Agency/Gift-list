// @vitest-environment happy-dom
import type { GiftCard as GiftCardData } from "@gift-list/contracts";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { click, settle } from "@/test/dom";
import { PublicGiftCard } from "@/ui/public-gift-card";

/**
 * D-75: a foreign wish of a public list carries the round heart over the photo.
 * The heart opens the prefilled form, keeps the link token so the source is
 * readable, and is a sibling of the card link — never a control inside a link.
 */

const navigation = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  navigate: vi.fn(),
}));

vi.mock("expo-router", async () => {
  const React = await import("react");
  return {
    router: navigation,
    Link: function Link({
      href,
      asChild,
      children,
    }: {
      href?: unknown;
      asChild?: boolean;
      children?: React.ReactElement<Record<string, unknown>>;
    }) {
      const target =
        typeof href === "string"
          ? href
          : (href as { pathname?: string } | null | undefined)?.pathname;
      if (!asChild) return React.createElement("a", { href: target }, children);
      return React.cloneElement(children as React.ReactElement<Record<string, unknown>>, {
        href: target,
      });
    },
  };
});

vi.mock("use-intl", async () => {
  const { readFileSync } = await import("node:fs");
  const { dirname, join } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const root = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
  const app = JSON.parse(
    readFileSync(join(root, "packages/contracts/src/i18n/ru/app.json"), "utf8"),
  ) as Record<string, unknown>;

  function lookup(catalog: unknown, key: string, values?: Record<string, unknown>): string {
    let node = catalog;
    for (const part of key.split(".")) {
      if (typeof node !== "object" || node == null || !(part in node)) return key;
      node = (node as Record<string, unknown>)[part];
    }
    if (typeof node !== "string") return key;
    return node.replace(/\{(\w+)\}/g, (_, name: string) => String(values?.[name] ?? ""));
  }

  function catalogFor(namespace: string): unknown {
    return namespace
      .split(".")
      .slice(1)
      .reduce<unknown>(
        (node, part) =>
          typeof node === "object" && node !== null
            ? (node as Record<string, unknown>)[part]
            : undefined,
        app,
      );
  }

  return {
    useTranslations:
      (namespace: string) => (key: string, values?: Record<string, unknown>) =>
        lookup(catalogFor(namespace), key, values),
    useLocale: () => "ru",
  };
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function gift(overrides: Partial<GiftCardData> = {}): GiftCardData {
  return {
    id: "g1",
    title: "Наушники",
    description: null,
    priceAmount: 250000,
    priceCurrency: "RUB",
    linkUrl: null,
    visibility: "PUBLIC",
    quantity: "SINGLE",
    expiresOn: null,
    archivedAt: null,
    tags: [],
    status: "OPEN",
    reservedBy: null,
    reservationLabel: null,
    ownerAction: null,
    ...overrides,
  };
}

let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  vi.resetAllMocks();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

async function render(card: GiftCardData, heart: boolean, listToken?: string) {
  await act(async () => {
    root.render(
      <PublicGiftCard gift={card} width={328} heart={heart} listToken={listToken} />,
    );
  });
  await settle(10);
}

function heart(): HTMLAnchorElement | null {
  return container.querySelector<HTMLAnchorElement>('[data-testid="gift-heart-g1"]');
}

describe("PublicGiftCard: сердечко на чужом желании (D-75)", () => {
  it("ведёт в форму с источником и не вложено в ссылку карточки", async () => {
    await render(gift(), true);

    const button = heart();
    expect(button).not.toBeNull();
    expect(button?.getAttribute("href")).toBe("/gifts/new?from=gift:g1");
    expect(button?.getAttribute("aria-label")).toBe("Добавить в мой вишлист");

    const cardLink = container.querySelector('[role="link"]');
    expect(cardLink?.contains(button as Node)).toBe(false);

    await click(button);
    expect(navigation.navigate).toHaveBeenCalledWith("/gifts/new?from=gift:g1");
  });

  it("в публичном списке по ссылке сохраняет токен источника", async () => {
    await render(gift(), true, "tok_1");

    expect(heart()?.getAttribute("href")).toBe(
      "/gifts/new?from=gift:g1&listToken=tok_1",
    );
  });

  it("на своём желании сердечка нет", async () => {
    await render(gift(), false);

    expect(heart()).toBeNull();
    // The card itself still opens the wish page.
    expect(container.querySelector('[role="link"]')?.getAttribute("href")).toBeTruthy();
  });
});
