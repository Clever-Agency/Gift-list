// @vitest-environment happy-dom
import type { ReservationCard as ReservationCardData } from "@gift-list/contracts";
import { formatPrice } from "@gift-list/contracts";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { click, settle } from "@/test/dom";
import { ReservationCard } from "@/ui/reservation-card";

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

const navigation = vi.hoisted(() => ({ navigate: vi.fn() }));

vi.mock("expo-router", async () => {
  const React = await import("react");
  return {
    router: navigation,
    // An honest `asChild`: the router's `Link` puts `href` and `onPress` onto its
    // only child and draws nothing of its own (`NavLink` draws the anchor).
    Link: function Link({
      href,
      asChild,
      children,
    }: {
      href: string;
      asChild?: boolean;
      children: React.ReactElement<Record<string, unknown>>;
    }) {
      if (!asChild) return React.createElement("a", { href }, children);
      return React.cloneElement(children, { href });
    },
  };
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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

function card(overrides: Partial<ReservationCardData> = {}): ReservationCardData {
  return {
    giftId: "g1",
    titleSnapshot: "Плед из шерсти мериноса",
    status: "RESERVED",
    ownerNick: "anya",
    dueAt: "2026-12-01",
    phase: "ACTIVE",
    bought: false,
    holderVisibleToOwner: false,
    holderVisibleToOthers: true,
    description: null,
    priceAmount: null,
    priceCurrency: null,
    photoUrl: null,
    canOpenGift: true,
    ...overrides,
  };
}

const noop = function noop() {};

async function render(node: ReactNode) {
  await act(async () => {
    host.render(node);
  });
  await settle(10);
}

function text(): string {
  return container.textContent ?? "";
}

function control(label: string): HTMLElement | undefined {
  return Array.from(
    container.querySelectorAll<HTMLElement>('button, [role="button"], [role="link"], [role="switch"]'),
  ).find((node) => (node.textContent ?? "").includes(label));
}

function byLabel(label: string): HTMLElement | null {
  return container.querySelector<HTMLElement>(`[aria-label="${label}"]`);
}

/**
 * Story 5.5/5.9 (`DESIGN.md` → ReservationCard, `EXPERIENCE.md` → «Подписи брони»,
 * D-80, D-84 п. 15): одна карточка брони держателя — снимок названия и описание по
 * две строки, чип-дата «до DD.MM.YYYY» поверх фото, «для @ник» ссылкой, подпись
 * этапа, чип «Куплено», одно видимое действие «Снять бронь» и ⋮ для остальных.
 */
describe("ReservationCard", () => {
  it("показывает снимок названия, «для @ник» и чип-дату с годом", async () => {
    await render(<ReservationCard card={card()} onRelease={noop} />);

    expect(text()).toContain("Плед из шерсти мериноса");
    expect(text()).toContain("для");
    expect(text()).toContain("@anya");
    // D-84 п. 15: срок — чип над фото с полным годом; нормальный этап не подписан.
    expect(text()).toContain("до 01.12.2026");
    expect(text()).not.toContain("Вы берёте");
  });

  /** Story 5.9: the deadline chip lives in the tag row over the photo plate. */
  it("чип-дата стоит поверх фото, в ряду тегов карточки", async () => {
    await render(<ReservationCard testID="reservation-g1" card={card()} onRelease={noop} />);

    const photo = container.querySelector('[data-testid="reservation-g1-photo"]');
    const due = container.querySelector('[data-testid="reservation-g1-due"]');
    expect(due).not.toBeNull();
    expect(due?.textContent).toBe("до 01.12.2026");
    expect(photo?.contains(due as Node)).toBe(true);
  });

  /** D-76 (правило 6): the note reads like the title — two clamped lines. */
  it("показывает описание, а без описания не рисует пустую строку", async () => {
    await render(
      <ReservationCard
        testID="reservation-g1"
        card={card({ description: "Мягкий, тёплый, 200×220 см" })}
        onRelease={noop}
      />,
    );

    const note = container.querySelector('[data-testid="reservation-g1-description"]');
    expect(note?.textContent).toBe("Мягкий, тёплый, 200×220 см");

    await act(async () => {
      host.render(<ReservationCard testID="reservation-g1" card={card()} onRelease={noop} />);
    });
    expect(container.querySelector('[data-testid="reservation-g1-description"]')).toBeNull();
  });

  it("показывает срок и подпись каждой незавершённой фазы", async () => {
    await render(
      <ReservationCard card={card({ phase: "AWAITING_GIVER" })} onRelease={noop} />,
    );
    expect(text()).toContain("до 01.12.2026");
    expect(text()).toContain("Срок истёк");

    await act(async () => {
      host.render(<ReservationCard card={card({ phase: "AWAITING_OWNER" })} onRelease={noop} />);
    });
    // CLE-124/S9b-3 (§10.6): the owner is no longer asked anything.
    expect(text()).toContain("Срок истёк");
    expect(text()).not.toContain("ждём ответа владельца");
  });

  /** Story 5.9: «Купил» — чип «Куплено»; снять отметку нельзя (D-80). */
  it("чип «Куплено» отражает флаг, подмены фазы нет", async () => {
    await render(<ReservationCard testID="reservation-g1" card={card({ bought: true })} onRelease={noop} />);

    const chip = container.querySelector('[data-testid="reservation-g1-bought-chip"]');
    expect(chip?.textContent).toBe("Куплено");
    expect(text()).not.toContain("Вы берёте");
  });

  it("без отметки «Купил» чипа «Куплено» на карточке нет", async () => {
    await render(<ReservationCard testID="reservation-g1" card={card()} onRelease={noop} />);

    expect(container.querySelector('[data-testid="reservation-g1-bought-chip"]')).toBeNull();
  });

  /**
   * D-84 п. 15 / правило 3: «Снять бронь» — одно видимое действие карточки; ⋮
   * рядом. «Купил», «Подарил», «Продлить» и переключатель видимости в карточку
   * больше не выводятся — это пункты меню экрана.
   */
  it("видимое действие карточки одно — «Снять бронь», рядом ⋮", async () => {
    const onRelease = vi.fn();
    const onMenu = vi.fn();
    await render(<ReservationCard card={card()} onRelease={onRelease} onMenu={onMenu} />);

    const release = control("Снять бронь");
    expect(release).toBeDefined();
    await click(release);
    expect(onRelease).toHaveBeenCalledTimes(1);

    expect(byLabel("Меню: Плед из шерсти мериноса")).not.toBeNull();
    // Ни «Купил», ни «Подарил», ни видимости: они живут в ⋮ экрана.
    expect(byLabel("Купил")).toBeNull();
    expect(control("Подарил")).toBeUndefined();
    expect(byLabel("Показывать другим гостям, что дарю я")).toBeNull();
    expect(container.querySelectorAll('[role="switch"]')).toHaveLength(0);
  });

  /** Story 5.9: stage «Подарено» stays on the card; the actions are not repeated. */
  it("в GIVEN карточка читает «Подарено» и держит «Снять бронь» и ⋮", async () => {
    await render(<ReservationCard card={card({ phase: "GIVEN" })} onRelease={noop} onMenu={noop} />);

    expect(text()).toContain("Подарено");
    expect(control("Снять бронь")).toBeDefined();
    expect(byLabel("Меню: Плед из шерсти мериноса")).not.toBeNull();
  });

  /** ARCH-A18: while wishes have no photos the plate is the v8 placeholder. */
  it("без photoUrl рисует заглушку, с photoUrl — настоящую картинку", async () => {
    await render(<ReservationCard testID="reservation-g1" card={card()} onRelease={noop} />);
    expect(container.querySelector('[data-testid="reservation-g1-image"]')).toBeNull();
    expect(container.querySelector('[data-testid="reservation-g1-photo"] svg')).not.toBeNull();

    await act(async () => {
      host.render(
        <ReservationCard
          testID="reservation-g1"
          card={card({ photoUrl: "https://cdn.example/p.jpg" })}
          onRelease={noop}
        />,
      );
    });
    const image = container.querySelector<HTMLImageElement>(
      '[data-testid="reservation-g1-image"]',
    );
    expect(image?.getAttribute("src")).toBe("https://cdn.example/p.jpg");
  });

  it("при canOpenGift основная зона — кнопка карточки, она открывает желание", async () => {
    const onOpenGift = vi.fn();
    await render(<ReservationCard card={card()} onOpenGift={onOpenGift} onRelease={noop} />);

    // `DESIGN.md` → Доступность: имя карточки — фраза из содержимого, а не действие.
    const button = container.querySelector<HTMLElement>('[role="button"]:not([aria-haspopup])');
    expect(button?.getAttribute("aria-label")).toBe(
      "Плед из шерсти мериноса, для @anya, до 01.12.2026",
    );
    await click(button);
    expect(onOpenGift).toHaveBeenCalledTimes(1);
  });

  it("без canOpenGift карточка не нажимается и не ссылается на деталь", async () => {
    const onOpenGift = vi.fn();
    await render(
      <ReservationCard card={card({ canOpenGift: false })} onOpenGift={onOpenGift} onRelease={noop} />,
    );

    const buttons = Array.from(container.querySelectorAll<HTMLElement>('[role="button"]'));
    // Единственная кнопка-роль — «Снять бронь»; карточки-кнопки с именем желания нет.
    expect(buttons.map((node) => (node.textContent ?? "").trim())).toEqual(["Снять бронь"]);
    expect(container.querySelector('[aria-label^="Плед из шерсти мериноса"]')).toBeNull();
    expect(onOpenGift).not.toHaveBeenCalled();
    // Действия остаются: карточка самодостаточна после unfriend/Block (A-14).
    expect(control("Снять бронь")).toBeDefined();
  });

  /**
   * D-75: a reservation is always a foreign wish, so the card carries the heart.
   * It opens the prefilled form and is a sibling of the card button; without
   * `canOpenGift` the source is unreachable, so there is no heart either.
   */
  it("сердечко ведёт в форму с источником и не вложено в кнопку карточки", async () => {
    await render(<ReservationCard testID="reservation-g1" card={card()} onOpenGift={noop} onRelease={noop} />);

    const heart = container.querySelector<HTMLAnchorElement>(
      '[data-testid="reservation-g1-heart"]',
    );
    expect(heart).not.toBeNull();
    expect(heart?.getAttribute("href")).toBe("/gifts/new?from=gift:g1");
    expect(heart?.getAttribute("aria-label")).toBe("Добавить в мой вишлист");

    const button = container.querySelector<HTMLElement>(
      '[role="button"]:not([aria-haspopup])',
    );
    expect(button?.contains(heart as Node)).toBe(false);

    await click(heart);
    expect(navigation.navigate).toHaveBeenCalledWith("/gifts/new?from=gift:g1");
  });

  it("без canOpenGift сердечка нет: источник недоступен", async () => {
    await render(<ReservationCard testID="reservation-g1" card={card({ canOpenGift: false })} onRelease={noop} />);

    expect(container.querySelector('[data-testid="reservation-g1-heart"]')).toBeNull();
  });

  /** A-14: the note is gated like the price — a stale payload cannot open it. */
  it("при canOpenGift = false описания нет, даже если оно осталось в данных", async () => {
    await render(
      <ReservationCard
        testID="reservation-g1"
        card={card({ canOpenGift: false, description: "Мягкий, тёплый, 200×220 см" })}
        onRelease={noop}
      />,
    );

    expect(container.querySelector('[data-testid="reservation-g1-description"]')).toBeNull();
  });

  /**
   * D-64.7: цена карточки — текущая цена желания; у недоступного желания цены нет,
   * даже если в данных она почему-то осталась.
   */
  it("показывает цену желания тем же форматтером, что карточка желания", async () => {
    await render(
      <ReservationCard
        card={card({ priceAmount: 250000, priceCurrency: "RUB" })}
        onRelease={noop}
      />,
    );

    expect(text()).toContain(formatPrice(250000, "RUB", "ru"));
    expect(text()).toContain("@anya");
  });

  it("при canOpenGift = false цены нет", async () => {
    await render(
      <ReservationCard
        card={card({ canOpenGift: false, priceAmount: 250000, priceCurrency: "RUB" })}
        onRelease={noop}
      />,
    );

    expect(text()).not.toContain(formatPrice(250000, "RUB", "ru"));
  });

  it("карточка на основе WishCard: фото-заглушка и действия соседом кнопки карточки", async () => {
    await render(
      <ReservationCard
        testID="reservation-g1"
        card={card({ priceAmount: 250000, priceCurrency: "RUB" })}
        onOpenGift={noop}
        onMenu={noop}
        onRelease={noop}
      />,
    );

    // Та же плитка-заглушка 4:5 и та же подпись названия, что у карточки желания.
    expect(container.querySelector('[data-testid="reservation-g1-photo"] svg')).not.toBeNull();
    expect(container.querySelector('[data-testid="reservation-g1-title"]')?.textContent).toBe(
      "Плед из шерсти мериноса",
    );
    // Действие живёт в footer — соседом кнопки, а не внутри неё.
    const button = container.querySelector<HTMLElement>('[role="button"]:not([aria-haspopup])');
    const footer = container.querySelector<HTMLElement>('[data-testid="reservation-g1-footer"]');
    expect(footer).not.toBeNull();
    expect(button?.contains(footer as Node)).toBe(false);
    expect(button?.contains(control("Снять бронь") as Node)).toBe(false);
  });

  /**
   * CLE-129, T4.4 / D-84 п. 15 (`DESIGN.md` → ReservationCard): «для @ника» — ссылка
   * на профиль владельца, и живёт она строкой брони, соседом кнопки карточки.
   */
  it("«для @ника» — ссылка на профиль, вне кнопки карточки", async () => {
    await render(<ReservationCard testID="reservation-g1" card={card()} onOpenGift={noop} onMenu={noop} onRelease={noop} />);

    const link = container.querySelector<HTMLElement>('[role="link"]');
    expect(link?.textContent).toBe("@anya");
    expect(link?.getAttribute("href")).toBe("/u/anya");

    const button = container.querySelector<HTMLElement>('[role="button"]:not([aria-haspopup])');
    const line = container.querySelector<HTMLElement>('[data-testid="reservation-g1-reservation"]');
    expect(line?.contains(link as Node)).toBe(true);
    expect(button?.contains(link as Node)).toBe(false);
  });

  it("⋯ открывает меню и имеет доступное имя", async () => {
    const onMenu = vi.fn();
    await render(<ReservationCard card={card()} onMenu={onMenu} onRelease={noop} />);

    const menu = byLabel("Меню: Плед из шерсти мериноса");
    expect(menu?.getAttribute("aria-haspopup")).toBe("dialog");
    // D-84 / правило 3: триггер — иконка `MoreVertical`, а не текстовый «⋯».
    expect(menu?.querySelector("svg")).not.toBeNull();
    expect(menu?.textContent).toBe("");
    // The screen owns the menu state; the ⋮ reports it when the card is told.
    expect(menu?.getAttribute("aria-expanded")).toBeNull();
    await click(menu);
    expect(onMenu).toHaveBeenCalledTimes(1);

    await act(async () => {
      host.render(<ReservationCard card={card()} onMenu={onMenu} menuExpanded onRelease={noop} />);
    });
    expect(byLabel("Меню: Плед из шерсти мериноса")?.getAttribute("aria-expanded")).toBe("true");
  });

  it("пока карточка занята, её действия не отправляют второй запрос", async () => {
    const onMenu = vi.fn();
    const onRelease = vi.fn();
    await render(<ReservationCard card={card()} busy onMenu={onMenu} onRelease={onRelease} />);

    await click(control("Снять бронь"));
    await click(byLabel("Меню: Плед из шерсти мериноса"));
    expect(onRelease).not.toHaveBeenCalled();
    expect(onMenu).not.toHaveBeenCalled();
  });
});
