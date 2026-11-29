// @vitest-environment happy-dom
import { formatPrice, type GiftCard as GiftCardData } from "@gift-list/contracts";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { click } from "@/test/dom";
import { WishCard } from "@/ui/gift-card";

/** The same catalogue the app ships, so the accessible name is not copied here. */
const app = JSON.parse(
  readFileSync(
    join(
      dirname(fileURLToPath(import.meta.url)),
      "../../../..",
      "packages/contracts/src/i18n/ru/app.json",
    ),
    "utf8",
  ),
) as {
  gift: {
    status: Record<string, string>;
  };
};

/** The card's `DESIGN.md` phrase, from the same catalogue the app ships. */
function cardLabel(card: GiftCardData): string {
  const price =
    card.priceAmount !== null && card.priceCurrency !== null
      ? formatPrice(card.priceAmount, card.priceCurrency, "ru")
      : null;
  // D-49: the owner card reads a legacy `RESERVED` payload as an open wish.
  // D-77: only a closed wish spells its status out; an open one has no word.
  const status = card.status === "CLOSED" ? app.gift.status.CLOSED : null;
  return [
    card.title,
    price,
    status,
    card.tags.length > 0
      ? card.tags
          .map(function labelOfTag(tag) {
            return tag.label;
          })
          .join(", ")
      : null,
  ]
    .filter(function hasText(part): part is string {
      return part != null && part.trim() !== "";
    })
    .join(", ");
}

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

  /** `app.gift.status` resolves the same way `useTranslations` prefixes a namespace. */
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

let host: Root;
let container: HTMLDivElement;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  host = createRoot(container);
});

afterEach(async () => {
  await act(async () => host.unmount());
  container.remove();
});

function textOf(): string {
  return container.textContent ?? "";
}

async function render(card: GiftCardData, onPress?: () => void) {
  await act(async () => {
    host.render(
      <WishCard
        gift={card}
        width={343}
        onPress={onPress}
      />,
    );
  });
}

describe("WishCard: статус", () => {
  /** `DESIGN.md` -> WishCard: a closed wish still spells out the status. */
  it("CLOSED: pill «Получен», без «Берёт»", async () => {
    await render(gift({ title: "Свитер", status: "CLOSED" }));

    expect(textOf()).toContain("Свитер");
    expect(textOf()).toContain("Получен");
    // Review M5: closing does not resurrect a holder who never shared the name.
    expect(textOf()).not.toContain("Берёт");
  });

  it("OPEN: статусом не подписан (D-77)", async () => {
    await render(gift({ title: "Наушники", status: "OPEN" }));

    expect(textOf()).toContain("Наушники");
    expect(textOf()).not.toContain("Открыт");
  });

  it("RESERVED из старого ответа: без статуса, имени и меток брони", async () => {
    await render(
      gift({
        status: "RESERVED",
        reservedBy: { id: "u2", nick: "oleg", displayName: "Олег" },
        ownerAction: "CONFIRM_GIVEN",
      }),
    );

    expect(textOf()).not.toContain("Открыт");
    expect(textOf()).not.toContain("Забронирован");
    expect(textOf()).not.toContain("Берёт");
    expect(textOf()).not.toContain("Ждёт вашего подтверждения");
    expect(textOf()).not.toContain("Срок брони истёк");
  });

  it("описание под названием обрезается двумя строками (D-76)", async () => {
    await render(
      gift({
        title: "Свитер",
        description:
          "Очень длинное описание подарка на несколько строк: чем он хорош и как его будут беречь",
      }),
    );

    expect(textOf()).toContain("Очень длинное описание подарка");
  });
});

describe("WishCard: цена", () => {
  it("цена рисуется через formatPrice в локали", async () => {
    await render(gift({ priceAmount: 250000, priceCurrency: "RUB" }));

    expect(textOf()).toContain(formatPrice(250000, "RUB", "ru"));
  });

  it("без цены строки цены нет", async () => {
    await render(gift({ priceAmount: null, priceCurrency: null }));

    expect(textOf()).not.toContain(formatPrice(250000, "RUB", "ru"));
    // Nothing that looks like a formatted amount: the title has no digits either.
    expect(/\d/.test(textOf())).toBe(false);
  });

  /** The pair is all-or-nothing: an amount without a currency cannot be formatted. */
  it("сумма без валюты не рисуется", async () => {
    await render(gift({ priceAmount: 250000, priceCurrency: null }));

    expect(textOf()).not.toContain("₽");
    expect(/\d/.test(textOf())).toBe(false);
  });

  it("валюта без суммы не рисуется", async () => {
    await render(gift({ priceAmount: null, priceCurrency: "BYN" }));

    expect(textOf()).not.toContain("BYN");
    expect(/\d/.test(textOf())).toBe(false);
  });
});

/** The card button is the first button of the list item. */
const CARD = '[role="listitem"] > [role="button"]';

/** `DESIGN.md` → Доступность: one phrase for the pressable main zone. */
describe("WishCard: доступное имя", () => {
  it("название, цена и все теги — в этом порядке, без слова «Открыт»", async () => {
    const cardData = gift({
      title: "Наушники",
      priceAmount: 250000,
      priceCurrency: "RUB",
      status: "OPEN",
      visibility: "PUBLIC",
      tags: [
        { catalogId: "tag_dream", label: "мечта" },
        { catalogId: "tag_need_now", label: "нужно сейчас" },
        { catalogId: "tag_someday", label: "когда-нибудь" },
        { catalogId: null, label: "своё" },
        { catalogId: null, label: "ещё одно" },
      ],
    });
    await render(cardData, vi.fn());

    const card = container.querySelector(CARD);
    expect(card?.getAttribute("aria-label")).toBe(
      [
        "Наушники",
        formatPrice(250000, "RUB", "ru"),
        "мечта, нужно сейчас, когда-нибудь, своё, ещё одно",
      ].join(", "),
    );
  });

  it("старый ответ с бронью: в имени нет ни статуса, ни имени держателя", async () => {
    const cardData = gift({
      status: "RESERVED",
      ownerAction: "EXPIRED_NO_REPLY",
      reservedBy: { id: "u2", nick: "oleg", displayName: "Олег" },
    });
    await render(cardData, vi.fn());

    const label = container.querySelector(CARD)?.getAttribute("aria-label") ?? "";
    expect(label).toBe(`Наушники, ${formatPrice(250000, "RUB", "ru")}`);
    expect(label).not.toContain("Открыт");
    expect(label).not.toContain("Забронирован");
    expect(label).not.toContain("Берёт Олег");
    expect(label).not.toContain("Срок брони истёк");
  });

  it("пустые части опускаются: без цены, тегов и брони лишних запятых нет", async () => {
    const cardData = gift({
      priceAmount: null,
      priceCurrency: null,
      status: "OPEN",
      tags: [],
      reservedBy: null,
      visibility: "SECRET",
    });
    await render(cardData, vi.fn());

    const card = container.querySelector(CARD);
    expect(card?.getAttribute("aria-label")).toBe("Наушники");
  });

  it("имя обновляется вместе с данными карточки", async () => {
    const onPress = vi.fn();
    const first = gift({ title: "Наушники", status: "OPEN", tags: [] });
    await render(first, onPress);
    expect(container.querySelector(CARD)?.getAttribute("aria-label")).toBe(
      `Наушники, ${formatPrice(250000, "RUB", "ru")}`,
    );

    const second = gift({
      title: "Свитер",
      status: "CLOSED",
      tags: [{ catalogId: null, label: "тёплое" }],
      visibility: "FRIENDS",
    });
    await render(second, onPress);
    const card = container.querySelector(CARD);
    expect(card?.getAttribute("aria-label")).toBe(
      `Свитер, ${formatPrice(250000, "RUB", "ru")}, Получен, тёплое`,
    );
    expect(card?.getAttribute("aria-label")).toBe(cardLabel(second));
    expect(card?.getAttribute("aria-label")).not.toContain("Наушники");
  });

  it("без onPress общего имени нет: карточка не кнопка", async () => {
    await render(gift({ tags: [{ catalogId: null, label: "своё" }] }));

    expect(container.querySelector(CARD)).toBeNull();
    expect(container.querySelectorAll('[role="button"]')).toHaveLength(0);
  });
});

/**
 * Story 2.2 + CLE-65: the card stays presentational: the list passes `onPress` to
 * open the edit route, and only then is the whole card a button. The listitem
 * wrapper stays outside either way, so a non-owner list can reuse the card without
 * a handler.
 */
describe("WishCard: нажатие", () => {
  it("с onPress вся карточка — кнопка с полным именем по DESIGN и зовёт onPress", async () => {
    const onPress = vi.fn();
    const cardData = gift({ title: "Наушники" });
    await render(cardData, onPress);

    const item = container.querySelector('[role="listitem"]');
    expect(item).not.toBeNull();

    const card = item?.querySelector(CARD);
    expect(card).not.toBeNull();
    expect(card?.getAttribute("aria-label")).toBe(
      `Наушники, ${formatPrice(250000, "RUB", "ru")}`,
    );
    // The press zone is the whole card: the button is the first thing in the item.
    expect(item?.firstElementChild).toBe(card);

    await click(card);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("без onPress карточка не кнопка, но listitem остаётся", async () => {
    await render(gift({ title: "Свитер" }));

    expect(container.querySelector('[role="listitem"]')).not.toBeNull();
    expect(container.querySelectorAll('[role="button"]')).toHaveLength(0);
    expect(textOf()).toContain("Свитер");
  });

  it("Enter на кнопке карточки открывает редактирование", async () => {
    const onPress = vi.fn();
    await render(gift({ title: "Наушники" }), onPress);

    const card = container.querySelector(CARD);
    // Focusable in the Tab order.
    expect(card?.getAttribute("tabindex")).toBe("0");
    await act(async () => {
      card?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

/**
 * D-54 (CLE-129): the visibility chip is gone from the card — visibility changes
 * only in the wish form, so the card never shows a «who sees» control or value.
 */
describe("WishCard: чипа видимости нет (D-54)", () => {
  it("на карточке одна кнопка — сама карточка, без чипа и слова видимости", async () => {
    const onPress = vi.fn();
    await render(
      gift({ title: "Наушники", status: "OPEN", visibility: "PUBLIC" }),
      onPress,
    );

    const item = container.querySelector('[role="listitem"]');
    const buttons = Array.from(item?.querySelectorAll('[role="button"]') ?? []);
    expect(buttons).toHaveLength(1);
    expect(item?.querySelector('[aria-haspopup="dialog"]')).toBeNull();
    expect(item?.querySelector("[aria-label^='Видимость:']")).toBeNull();
    expect(textOf()).not.toContain("Видимость");
    expect(textOf()).not.toContain("Всем");
    expect(textOf()).not.toContain("Друзьям");
    expect(textOf()).not.toContain("Секрет");

    await click(buttons[0]);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each(["CLOSED", "OPEN"] as const)(
    "%s: ни чипа, ни слова видимости",
    async (status) => {
      await render(
        gift({
          status,
          visibility: "FRIENDS",
          archivedAt: status === "OPEN" ? "2026-10-01T00:00:00.000Z" : null,
        }),
      );

      expect(container.querySelectorAll('[role="button"]')).toHaveLength(0);
      expect(container.querySelector("[aria-label^='Видимость:']")).toBeNull();
      expect(textOf()).not.toContain("Видимость");
      expect(textOf()).not.toContain("Друзьям");
    },
  );
});

/**
 * `DESIGN.md` -> WishCard, `EXPERIENCE.md` -> Tags (CLE-150): two tag places — one or
 * two tags show every chip, a longer list keeps the first tag and one «+N». Labels
 * come from the server DTO, so fixed tag captions are never translated on the client
 * and custom text stays as stored.
 */
describe("WishCard: теги", () => {
  it("показывает серверные подписи фиксированного и своего тега без клиентских переводов", async () => {
    await render(
      gift({
        tags: [
          { catalogId: "tag_dream", label: "подарок-сюрприз" },
          { catalogId: null, label: "своё" },
        ],
      }),
    );

    expect(textOf()).toContain("подарок-сюрприз");
    expect(textOf()).toContain("своё");
    // The fixed tag's label is exactly what the server sent, not a local caption.
    expect(textOf()).not.toContain("мечта");
    expect(container.querySelector('[role="checkbox"]')).toBeNull();
    expect(container.querySelectorAll('[role="button"]')).toHaveLength(0);
  });

  it("пять тегов: первый тег и «+4» — две «места» карточки", async () => {
    await render(
      gift({
        tags: [
          { catalogId: "tag_dream", label: "мечта" },
          { catalogId: "tag_need_now", label: "нужно сейчас" },
          { catalogId: "tag_someday", label: "когда-нибудь" },
          { catalogId: null, label: "своё" },
          { catalogId: null, label: "ещё одно" },
        ],
      }),
    );

    expect(textOf()).toContain("мечта");
    expect(textOf()).toContain("+4");
    expect(textOf()).not.toContain("нужно сейчас");
    expect(textOf()).not.toContain("когда-нибудь");
    expect(textOf()).not.toContain("своё");
    expect(textOf()).not.toContain("ещё одно");
    expect(container.querySelector('[data-testid="gift-tags"]')).not.toBeNull();
  });

  /** DESIGN.md -> WishCard: two tags fit; the third becomes «+2». */
  it("граница карточки: два тега без «+N»", async () => {
    await render(
      gift({
        tags: [
          { catalogId: "tag_dream", label: "мечта" },
          { catalogId: "tag_need_now", label: "нужно сейчас" },
        ],
      }),
    );

    const row = container.querySelector('[data-testid="gift-tags"]') as HTMLElement;
    expect(row).not.toBeNull();
    expect(row.childElementCount).toBe(2);
    expect(textOf()).toContain("мечта");
    expect(textOf()).toContain("нужно сейчас");
    expect(container.querySelector('[data-testid="gift-tags-more"]')).toBeNull();
  });

  it("граница карточки: третий тег даёт «+2» и скрыт из видимого ряда", async () => {
    await render(
      gift({
        tags: [
          { catalogId: "tag_dream", label: "мечта" },
          { catalogId: "tag_need_now", label: "нужно сейчас" },
          { catalogId: "tag_someday", label: "когда-нибудь" },
        ],
      }),
    );

    const row = container.querySelector('[data-testid="gift-tags"]') as HTMLElement;
    expect(row.childElementCount).toBe(2);
    expect(container.querySelector('[data-testid="gift-tags-1"]')).toBeNull();
    expect(textOf()).not.toContain("нужно сейчас");
    expect(container.querySelector('[data-testid="gift-tags-more"]')?.textContent).toBe("+2");
  });

  it("длинный свой тег остаётся в разметке целиком, но визуально обрезан", async () => {
    const longTag = "очень длинный собственный тег";
    await render(gift({ tags: [{ catalogId: null, label: longTag }] }));

    // The full text stays in the DOM (the crop is visual only), so nothing is lost
    // for the card name or for copy-paste.
    expect(textOf()).toContain(longTag);
  });

  it("без тегов ряда нет", async () => {
    await render(gift({ tags: [] }));

    expect(container.querySelector('[data-testid="gift-tags"]')).toBeNull();
  });

  it("все теги входят в доступное имя карточки в порядке показа, действие прежнее", async () => {
    const onPress = vi.fn();
    const labels = ["мечта", "нужно сейчас", "когда-нибудь", "своё", "ещё одно"];
    const tags = labels.map(function tagOfLabel(label, index) {
      return {
        catalogId: index < 3 ? `tag_${index}` : null,
        label,
      };
    });
    const cardData = gift({ tags });
    await render(cardData, onPress);

    const card = container.querySelector(CARD);
    expect(card).not.toBeNull();
    expect(card?.getAttribute("aria-label")).toBe(cardLabel(cardData));
    // Tags behind «+N» are still announced through the card name.
    for (const hiddenLabel of ["своё", "ещё одно"]) {
      expect(textOf()).not.toContain(hiddenLabel);
      expect(card?.getAttribute("aria-label")).toContain(hiddenLabel);
    }

    await click(card);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("визуальный порядок чипов не меняется: первый тег, затем «+N», без кнопок", async () => {
    await render(
      gift({
        tags: [
          { catalogId: "tag_dream", label: "мечта" },
          { catalogId: "tag_need_now", label: "нужно сейчас" },
          { catalogId: "tag_someday", label: "когда-нибудь" },
          { catalogId: null, label: "своё" },
          { catalogId: null, label: "ещё одно" },
        ],
      }),
    );

    const row = container.querySelector('[data-testid="gift-tags"]') as HTMLElement;
    expect(
      Array.from(row.children).map(function chipText(chip) {
        return chip.textContent;
      }),
    ).toEqual(["мечта", "+4"]);
    // The row is not a control and has no presses of its own.
    expect(row.getAttribute("role")).toBeNull();
    expect(row.querySelectorAll('[role="button"]')).toHaveLength(0);
  });

  it("без onPress теги и «+N» доступны, лишних кнопок нет", async () => {
    await render(
      gift({
        status: "CLOSED",
        tags: [
          { catalogId: "tag_dream", label: "мечта" },
          { catalogId: null, label: "своё" },
          { catalogId: null, label: "ещё одно" },
          { catalogId: null, label: "четвёртое" },
        ],
      }),
    );

    expect(textOf()).toContain("Получен");
    expect(textOf()).toContain("мечта");
    expect(textOf()).toContain("+3");
    const more = container.querySelector('[data-testid="gift-tags-more"]') as HTMLElement;
    expect(more).not.toBeNull();
    expect(more.getAttribute("aria-label")).toContain("четвёртое");
    expect(container.querySelectorAll('[role="button"]')).toHaveLength(0);
  });
});

/**
 * D-49 (CLE-124): the owner card never shows a reservation. Even a stale payload
 * with `status`, `reservedBy` and `ownerAction` is drawn as an open wish: one
 * listitem, no strip and no extra buttons.
 */
describe("WishCard: у владельца нет признаков брони (D-49)", () => {
  function legacyCard(overrides: Partial<GiftCardData> = {}): GiftCardData {
    return gift({
      status: "RESERVED",
      ownerAction: "EXPIRED_NO_REPLY",
      reservedBy: { id: "u2", nick: "oleg", displayName: "Олег" },
      ...overrides,
    });
  }

  it("старый ответ с бронью: без полосы, без имени и без лишних кнопок", async () => {
    const onPress = vi.fn();
    await render(legacyCard(), onPress);

    expect(container.querySelector("[data-testid='owner-action-label']")).toBeNull();
    expect(container.querySelector("[data-testid='owner-action-received']")).toBeNull();
    expect(container.querySelector("[data-testid='owner-action-keep']")).toBeNull();

    const visible = textOf();
    for (const label of [
      "Забронирован",
      "Берёт",
      "Срок брони истёк",
      "Ждёт вашего подтверждения",
      "Получил",
      "Не получал, оставить бронь",
    ]) {
      expect(visible).not.toContain(label);
    }

    const items = container.querySelectorAll('[role="listitem"]');
    expect(items).toHaveLength(1);
    // The card button is the only control, with no visibility chip next to it.
    expect(items[0]?.querySelectorAll('[role="button"]')).toHaveLength(1);
  });

  it("«Отметить полученным» остаётся обычным действием меню, а не полосой", async () => {
    await act(async () => {
      host.render(<WishCard gift={legacyCard()} width={343} onPress={vi.fn()} />);
    });

    expect(container.querySelector("[data-testid='owner-action-label']")).toBeNull();
    expect(textOf()).not.toContain("Срок брони истёк");
  });
});
