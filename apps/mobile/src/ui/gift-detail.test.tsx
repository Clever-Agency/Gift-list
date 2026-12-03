// @vitest-environment happy-dom
import type { GiftCard as GiftCardData } from "@gift-list/contracts";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { paintedValue } from "@/test/tamagui-css";
import { GiftDetail } from "@/ui/gift-detail";

/**
 * The page of one wish (`DESIGN.md` → «Фото на странице желания», «WishCard», D-76,
 * D-77, D-78): the photo plate on top, every tag under it, then the title and the
 * rest; a booked wish of somebody else wears the lock, the owner never sees one; the
 * back link names the list the wish was opened from.
 */

vi.mock("expo-router", async () => {
  const React = await import("react");
  return {
    router: { back: vi.fn(), push: vi.fn(), replace: vi.fn(), navigate: vi.fn() },
    // The real `Link asChild` hands its `href` to the child; the stub keeps the
    // target visible as `data-href` so a test can assert where a link leads.
    Link: ({ href, children }: { href?: unknown; children?: React.ReactNode }) =>
      React.createElement("span", { "data-href": String(href) }, children),
  };
});

vi.mock("use-intl", async () => {
  const { readFileSync } = await import("node:fs");
  const { dirname, join } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const root = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
  function read(name: string): Record<string, unknown> {
    return JSON.parse(
      readFileSync(join(root, `packages/contracts/src/i18n/ru/${name}.json`), "utf8"),
    ) as Record<string, unknown>;
  }
  const catalogs = { app: read("app"), common: read("common") };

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
    const [head, ...rest] = namespace.split(".");
    const base = head === "common" ? catalogs.common : catalogs.app;
    return rest.reduce<unknown>(
      (node, part) =>
        typeof node === "object" && node !== null
          ? (node as Record<string, unknown>)[part]
          : undefined,
      base,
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
    description: "Беспроводные, чёрные.",
    priceAmount: 1590000,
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
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

function text(): string {
  return container.textContent ?? "";
}

function node(testID: string): HTMLElement | null {
  return container.querySelector<HTMLElement>(`[data-testid="${testID}"]`);
}

async function render(element: React.ReactNode) {
  await act(async () => {
    root.render(element);
  });
}

describe("GiftDetail: фото, теги и «назад»", () => {
  it("сверху фото-плитка 4:5 → 16:9, под ней все теги, затем название (D-76)", async () => {
    await render(
      <GiftDetail
        gift={gift({
          tags: [
            { catalogId: "t1", label: "мечта" },
            { catalogId: "t2", label: "нужно сейчас" },
            { catalogId: "t3", label: "для дома" },
          ],
        })}
        viewer="guest"
        backHref="/u/anya"
      />,
    );

    const photo = node("gift-photo") as HTMLElement;
    const heading = container.querySelector('[role="heading"][aria-level="1"]') as HTMLElement;
    expect(photo).not.toBeNull();
    // The plate is the first block of the page, the title comes after the tags.
    const firstBlock = node("gift-detail")?.firstElementChild;
    expect(firstBlock?.contains(photo)).toBe(true);
    const html = container.innerHTML;
    expect(html.indexOf("мечта")).toBeLessThan(html.indexOf("Наушники"));
    expect(html.indexOf("data-testid=\"gift-photo\"")).toBeLessThan(html.indexOf("мечта"));
    expect(heading).not.toBeNull();

    // The plate is 4:5 on a phone and 16:9 from the `medium` breakpoint.
    expect(paintedValue(photo, "aspect-ratio", 360)).toMatch(/0\.8|4\s*\/\s*5/);
    expect(paintedValue(photo, "aspect-ratio", 1024)).toMatch(/1\.77|16\s*\/\s*9/);

    // Every tag is unfolded: the page never collapses them into «+N».
    for (const label of ["мечта", "нужно сейчас", "для дома"]) {
      expect(text()).toContain(label);
    }
    expect(text()).not.toContain("+2");
  });

  it("у гостя бронь — замок на фото, у владельца признака брони нет (D-77, D-49)", async () => {
    await render(<GiftDetail gift={gift({ status: "RESERVED" })} viewer="guest" />);

    const lock = node("gift-photo-reserved") as HTMLElement;
    expect(lock).not.toBeNull();
    expect(lock.getAttribute("role")).toBe("img");
    expect(lock.getAttribute("aria-label")).toBe("Забронировано");
    // The lock replaces the text pill of the status.
    expect(text()).not.toContain("Забронирован");

    await render(<GiftDetail gift={gift({ status: "RESERVED" })} viewer="owner" />);
    expect(node("gift-photo-reserved")).toBeNull();
    expect(text()).not.toContain("Забронирован");
  });

  /**
   * D-75: the heart belongs to a foreign wish and opens the prefilled form; the
   * owner never gets it, even if a caller hands a target by mistake.
   */
  it("у чужого желания сердечко ведёт в форму, у владельца его нет", async () => {
    const href = "/gifts/new?from=gift:g1";

    await render(<GiftDetail gift={gift()} viewer="guest" heartHref={href} />);
    const heart = node("gift-heart");
    expect(heart).not.toBeNull();
    expect(heart?.getAttribute("href")).toBe(href);
    expect(heart?.getAttribute("aria-label")).toBe("Добавить в мой вишлист");
    // The heart is a sibling of the photo plate, not nested in the page link.
    expect(heart?.closest('[data-href]')).toBeNull();

    await render(<GiftDetail gift={gift()} viewer="owner" heartHref={href} />);
    expect(node("gift-heart")).toBeNull();
  });

  it("без адреса источника сердечка нет", async () => {
    await render(<GiftDetail gift={gift()} viewer="guest" />);

    expect(node("gift-heart")).toBeNull();
  });

  it("у закрытого желания остаётся «Получен»", async () => {
    await render(<GiftDetail gift={gift({ status: "CLOSED" })} viewer="owner" />);

    expect(text()).toContain("Получен");
  });

  /**
   * `docs/ui-rules.md` → правило 9 (CLE-150, P2.7): уровни видимости — короткие
   * существительные в именительном падеже, те же слова, что в форме, а не
   * «Всем / Друзьям». Блок видит только владелец.
   */
  it("владельцу «Кто видит» пишет уровень словами «Все / Друзья / Секрет»", async () => {
    const levels = [
      ["PUBLIC", "Все"],
      ["FRIENDS", "Друзья"],
      ["SECRET", "Секрет"],
    ] as const;

    for (const [visibility, label] of levels) {
      await render(<GiftDetail gift={gift({ visibility })} viewer="owner" />);
      expect(node("gift-visibility")?.textContent).toContain(label);
    }

    await render(<GiftDetail gift={gift({ visibility: "PUBLIC" })} viewer="guest" />);
    expect(node("gift-visibility")).toBeNull();
  });

  it("«Назад к списку желаний» ведёт на вишлист владельца (D-78)", async () => {
    await render(<GiftDetail gift={gift()} viewer="guest" backHref="/u/anya" />);

    const link = container.querySelector('[data-href="/u/anya"]');
    expect(link?.textContent).toBe("Назад к списку желаний");
  });

  it("из броней «Назад» называет и открывает брони (правило 13)", async () => {
    await render(
      <GiftDetail
        gift={gift()}
        viewer="guest"
        backHref="/reservations"
        backLabel="К броням"
      />,
    );

    const link = container.querySelector('[data-href="/reservations"]');
    expect(link?.textContent).toBe("К броням");
  });
});
