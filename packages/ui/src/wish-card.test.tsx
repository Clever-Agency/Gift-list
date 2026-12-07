// @vitest-environment happy-dom
import { act } from "react";
import { describe, expect, it, vi } from "vitest";
import { StatusPill } from "./status-pill";
import { TagChipList } from "./tag-chip";
import { createMount, declarationsFor, stateValues } from "./test-utils";
import { WishCard } from "./wish-card";

const mounted = createMount();

function plusHidden(hidden: number): string {
  return `+${hidden}`;
}


describe("WishCard", () => {
  it("карточка — элемент списка с названием, описанием, ценой, статусом и бронью", async () => {
    const { container, render } = mounted();
    await render(
      <WishCard
        title="Плед"
        description="Мягкий и тёплый"
        price="2 500 ₽"
        status={<StatusPill status="closed" label="Получен" />}
        reservation="Забронировал Аня"
      />,
    );

    const card = container.querySelector("[role='listitem']") as HTMLElement;
    expect(card).not.toBeNull();
    expect(card.textContent).toContain("Плед");
    expect(card.textContent).toContain("Мягкий и тёплый");
    expect(card.textContent).toContain("2 500 ₽");
    expect(card.textContent).toContain("Получен");
    expect(card.textContent).toContain("Забронировал Аня");
    expect(card.querySelector("[role='button']")).toBeNull();
  });

  it("listItem={false}: роли listitem у карточки нет — её несёт обёртка ячейки", async () => {
    const { container, render } = mounted();
    await render(
      <WishCard
        title="Плед"
        listItem={false}
      />,
    );

    expect(container.querySelector("[role='listitem']")).toBeNull();
    expect(container.textContent).toContain("Плед");
  });

  /**
   * CLE-129, T4.4: with `href` the press zone is a real `<a>`, so a browser can
   * open the wish page in a new tab; the card stays the `listitem` around it.
   */
  it("с href основная зона — настоящая ссылка на страницу желания", async () => {
    const { container, render } = mounted();
    await render(
      <WishCard
        title="Плед"
        href="/gifts/g1"
        pressLabel="Плед"
      />,
    );

    const link = container.querySelector("[role='link']") as HTMLElement;
    expect(link).not.toBeNull();
    expect(link.tagName).toBe("A");
    expect(link.getAttribute("href")).toBe("/gifts/g1");
    expect(link.getAttribute("aria-label")).toBe("Плед");
    // The list item stays the outer element of the cell.
    expect(container.querySelector("[role='listitem']")?.contains(link)).toBe(true);
  });

  it("с onPress вся карточка — кнопка с именем, Enter и Space тоже нажимают", async () => {    const onPress = vi.fn();
    const { container, render } = mounted();
    await render(
      <WishCard
        title="Плед"
        onPress={onPress}
        pressLabel="Плед, 2 500 ₽"
      />,
    );

    const button = container.querySelector("[role='button']") as HTMLElement;
    expect(button.getAttribute("aria-label")).toBe("Плед, 2 500 ₽");
    await act(async () => {
      button.click();
    });
    await act(async () => {
      button.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      button.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    });
    expect(onPress).toHaveBeenCalledTimes(3);
  });

  it("без pressLabel имя кнопки собирается из содержимого, а не из одного названия", async () => {
    const { container, render } = mounted();
    await render(
      <WishCard
        title="Плед"
        price="2 500 ₽"
        onPress={vi.fn()}
      />,
    );

    const button = container.querySelector("[role='button']") as HTMLElement;
    expect(button.getAttribute("aria-label")).toBeNull();
    expect(button.textContent).toContain("Плед");
    expect(button.textContent).toContain("2 500 ₽");
  });

  /**
   * D-54: the card has no visibility chip and no «who sees» control — visibility
   * changes only in the wish form. The card button is the only control of the card.
   */
  it("D-54: на карточке нет чипа видимости и второй кнопки", async () => {
    const { container, render } = mounted();
    await render(
      <WishCard
        title="Плед"
        reservation="Забронировал Аня"
        onPress={vi.fn()}
        pressLabel="Плед"
      />,
    );

    const buttons = Array.from(container.querySelectorAll("[role='button']"));
    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.getAttribute("aria-label")).toBe("Плед");
    expect(container.textContent).not.toContain("Все");
    expect(container.textContent).not.toContain("Друзья");
    expect(container.textContent).not.toContain("Секрет");
  });

  it("v8: фото-плитка 4:5 с радиусом 16 и тенью карточки, текст под фото", async () => {
    const { container, render } = mounted();
    await render(
      <WishCard
        testID="card"
        title="Плед"
        price="2 500 ₽"
      />,
    );

    const photo = container.querySelector<HTMLElement>("[data-testid='card-photo']");
    expect(photo).not.toBeNull();
    expect(declarationsFor(photo as Element, "border-radius").map((one) => one.value)).toContain(
      "var(--t-radius-lg)",
    );
    // The theme carries the v8 elevation as one value (`$shadow-card`): the plate
    // takes it as the `--shadow-card` variable of the active theme.
    const shadow = declarationsFor(photo as Element, "box-shadow").map((one) => one.value).join(" ");
    expect(shadow).toContain("var(--shadow-card)");

    // The placeholder is a picture: the moon is decorative and no text sits on the photo.
    expect(photo?.querySelector("svg")).not.toBeNull();
    expect(photo?.textContent).toBe("");
    // The title is the first text of the card, after the photo plate.
    expect(container.querySelector("[role='listitem']")?.textContent?.startsWith("Плед")).toBe(true);
  });

  /**
   * A collection idea carries a real picture: the plate draws it with `object-fit:
   * cover`, and the moon stand-in leaves. Without the URL the stand-in stays.
   */
  it("с imageUrl на плитке настоящая картинка, без него — заглушка", async () => {
    const { container, render } = mounted();
    await render(
      <WishCard
        testID="card"
        title="Термос"
        imageUrl="https://cdn.example.com/termos.jpg"
      />,
    );

    const image = container.querySelector<HTMLImageElement>("[data-testid='card-image']");
    expect(image).not.toBeNull();
    expect(image?.getAttribute("src")).toBe("https://cdn.example.com/termos.jpg");
    expect(image?.getAttribute("alt")).toBe("");
    expect(container.querySelector("[data-testid='card-photo'] svg")).toBeNull();
  });

  it("без imageUrl плитка остаётся заглушкой с месяцем", async () => {
    const { container, render } = mounted();
    await render(<WishCard testID="card" title="Термос" />);

    expect(container.querySelector("[data-testid='card-image']")).toBeNull();
    expect(container.querySelector("[data-testid='card-photo'] svg")).not.toBeNull();
  });

  it("v8: без onPress тень не поднимается на hover", async () => {
    const { container, render } = mounted();
    await render(<WishCard testID="card" title="Плед" />);

    const photo = container.querySelector<HTMLElement>("[data-testid='card-photo']") as HTMLElement;
    const hoverShadows = declarationsFor(photo, "box-shadow", true);
    expect(hoverShadows).toEqual([]);
  });

  /**
   * CLE-129, T2.2: the hover belongs to the whole card, not only to the photo.
   * The card button is the Tamagui group, so the plate lifts its shadow and the
   * title is underlined when the pointer is anywhere over the card. The general
   * `$muted` fill of `Pressable` is off — the card paints its own hover.
   */
  it("hover на всей карточке: группа кнопки поднимает тень плитки и подчёркивает название", async () => {
    const { container, render } = mounted();
    await render(
      <WishCard
        testID="card"
        title="Плед"
        onPress={vi.fn()}
        pressLabel="Плед"
      />,
    );

    const button = container.querySelector<HTMLElement>("[role='button']") as HTMLElement;
    expect(button.classList.contains("t_group_true")).toBe(true);
    // No muted fill on the whole card: the plate and the title carry the hover.
    expect(stateValues(button, "hover", "background-color")).toEqual([]);

    const photo = container.querySelector<HTMLElement>("[data-testid='card-photo']") as HTMLElement;
    const hoverShadow = declarationsFor(photo, "box-shadow", true);
    expect(hoverShadow.length).toBeGreaterThan(0);
    // Only a hover of the group paints the shadow — not a hover of the plate itself.
    for (const declaration of hoverShadow) {
      expect(declaration.selector).toContain(".t_group_true");
    }
    expect(hoverShadow.map((declaration) => declaration.value).join(" ")).toContain(
      "var(--shadow-card-hover)",
    );
    // The shadow glides with the shared `quick` preset; the card does not scale.
    expect(photo.style.transition).toContain("160ms");
    expect(stateValues(photo, "hover", "transform")).toEqual([]);

    const title = container.querySelector<HTMLElement>("[data-testid='card-title']") as HTMLElement;
    const hoverDecoration = declarationsFor(title, "text-decoration-line", true);
    expect(hoverDecoration.map((declaration) => declaration.value)).toEqual(["underline"]);
    for (const declaration of hoverDecoration) {
      expect(declaration.selector).toContain(".t_group_true");
    }
  });

  it("v8: без onPress у названия нет hover-подчёркивания", async () => {
    const { container, render } = mounted();
    await render(<WishCard testID="card" title="Плед" />);

    const title = container.querySelector<HTMLElement>("[data-testid='card-title']") as HTMLElement;
    expect(declarationsFor(title, "text-decoration-line", true)).toEqual([]);
  });

  it("StatusPill — подпись словом, не кнопка", async () => {
    const { container, render } = mounted();
    await render(<StatusPill status="closed" label="Закрыто" />);

    expect(container.textContent).toBe("Закрыто");
    expect(container.querySelector("[role='button']")).toBeNull();
  });

  /**
   * `ReservationCard` puts its actions in the `footer` slot: they are a sibling of
   * the card button, so no control is nested inside another and Tab goes card
   * first, actions next.
   */
  it("footer — сосед кнопки карточки, а не её содержимое", async () => {
    const { container, render } = mounted();
    await render(
      <WishCard
        testID="card"
        title="Плед"
        reserved
        reservedLabel="Забронировано"
        onPress={vi.fn()}
        pressLabel="Плед, Забронировано"
        footer={<button type="button">Подарил</button>}
      />,
    );

    const footer = container.querySelector<HTMLElement>("[data-testid='card-footer']");
    const cardButton = container.querySelector<HTMLElement>("[role='button']") as HTMLElement;
    expect(footer).not.toBeNull();
    expect(cardButton.contains(footer as Node)).toBe(false);
    expect(footer?.textContent).toBe("Подарил");
  });

  /**
   * CLE-129, T4.2: the reservation line is a sibling of the card button, so the
   * holder's name can be a link — a control is never nested in the card button.
   */
  it("строка брони — сосед кнопки карточки, имя-ссылка не вложена в кнопку", async () => {
    const { container, render } = mounted();
    await render(
      <WishCard
        testID="card"
        title="Плед"
        reserved
        reservedLabel="Забронировано"
        onPress={vi.fn()}
        pressLabel="Плед, Забронировано"
        reservation={
          <span>
            Берёт <a href="/u/anna">Анна</a>
          </span>
        }
      />,
    );

    const line = container.querySelector<HTMLElement>("[data-testid='card-reservation']");
    const cardButton = container.querySelector<HTMLElement>("[role='button']");
    expect(line).not.toBeNull();
    expect(cardButton?.contains(line as Node)).toBe(false);
    expect(line?.querySelector("a")?.getAttribute("href")).toBe("/u/anna");
    expect(line?.textContent).toBe("Берёт Анна");
  });

  /**
   * CLE-135: on the screen «⋯» stands above the reservation line, so Tab and
   * TalkBack must meet it first too (2.4.3). The menu is absolutely positioned
   * inside the photo area, so the order in the DOM does not move it.
   */
  it("«⋯» идёт до строки брони — порядок фокуса совпадает с видом", async () => {
    const { container, render } = mounted();
    await render(
      <WishCard
        testID="card"
        title="Плед"
        reserved
        reservedLabel="Забронировано"
        onPress={vi.fn()}
        pressLabel="Плед, Забронировано"
        menu={<button type="button" aria-label="Меню">⋯</button>}
        reservation="Забронировал Аня"
      />,
    );

    const menu = container.querySelector<HTMLElement>("[aria-label='Меню']") as HTMLElement;
    const line = container.querySelector<HTMLElement>("[data-testid='card-reservation']") as HTMLElement;
    expect(menu).not.toBeNull();
    expect(line).not.toBeNull();
    expect(menu.compareDocumentPosition(line)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  /**
   * CLE-150 / `DESIGN.md` → WishCard: the tags ride on the photo plate's bottom
   * (`$2` inset) and never stand in the text block under the photo. The rule is two
   * places, so four tags read as the first tag and «+3».
   */
  it("теги стоят поверх фото снизу, а не в текстовой части карточки", async () => {
    const { container, render } = mounted();
    await render(
      <WishCard
        testID="card"
        title="Плед"
        reserved
        reservedLabel="Забронировано"
        tags={
          <TagChipList
            labels={["мечта", "нужно сейчас", "когда-нибудь", "своё"]}
            moreLabel={plusHidden}
          />
        }
        reservation="Забронировал Аня"
      />,
    );

    const card = container.querySelector("[role='listitem']") as HTMLElement;
    const photo = container.querySelector("[data-testid='card-photo']") as HTMLElement;
    const row = container.querySelector("[data-testid='card-tags']") as HTMLElement;
    expect(row).not.toBeNull();
    // The row is a child of the plate, so the plate's rounded corners clip it.
    expect(photo.contains(row)).toBe(true);
    expect(photo.textContent).toContain("мечта");
    expect(photo.textContent).toContain("+3");
    expect(row.textContent).not.toContain("своё");
    expect(getComputedStyle(photo).position).toBe("relative");
    expect(getComputedStyle(row).position).toBe("absolute");
    expect(getComputedStyle(row).zIndex).toBe("1");
    // Under the photo the card keeps the title and the reservation line only.
    expect(card.textContent).toContain("Плед");
    expect(card.textContent).toContain("Забронировал Аня");
    expect(card.querySelector("[role='button']")).toBeNull();
    expect(card.querySelector("[role='checkbox']")).toBeNull();
  });

  /**
   * D-77: an open wish is never labelled. A normal state needs no chip and no word;
   * only the reserved lock and the closed pill carry meaning.
   */
  it("D-77: открытое желание статусом не подписано", async () => {
    const { container, render } = mounted();
    await render(<WishCard title="Плед" price="2 500 ₽" />);

    const card = container.querySelector("[role='listitem']") as HTMLElement;
    expect(card.textContent).toBe("Плед2 500 ₽");
    expect(card.querySelector("[role='img']")).toBeNull();
  });

  /**
   * D-76 / `docs/ui-rules.md` → п. 6: the note under the title is two lines with an
   * ellipsis, the same as the title; the full text waits on the wish page.
   */
  it("описание — две строки с многоточием под названием", async () => {
    const { container, render } = mounted();
    await render(
      <WishCard
        testID="card"
        title="Тёплый свитер"
        description="Очень длинное описание подарка на несколько строк: чем он хорош и как его будут беречь"
      />,
    );

    const title = container.querySelector<HTMLElement>("[data-testid='card-title']") as HTMLElement;
    const description = container.querySelector<HTMLElement>(
      "[data-testid='card-description']",
    ) as HTMLElement;
    expect(description).not.toBeNull();
    // The description stands right under the title and clamps to the same two lines.
    expect(title.nextElementSibling).toBe(description);
    // The same two-line clamp as the title: Tamagui emits the `-webkit-line-clamp`
    // atom (`_wlc-…`) for `numberOfLines`. The description carries exactly the atom
    // set of the title, so it is clamped to the same two lines.
    function clampAtoms(element: Element): string[] {
      return Array.from(element.classList).filter(function atomOf(name) {
        return name.startsWith("_wlc-") || name.startsWith("_wbo-");
      });
    }
    expect(clampAtoms(title).length).toBeGreaterThan(0);
    expect(clampAtoms(description)).toEqual(clampAtoms(title));
    expect(description.textContent).toContain("Очень длинное описание");
  });

  /**
   * D-77 / `DESIGN.md` → PhotoOverlay: a viewer's reserved wish carries the dark
   * scrim and the lock over the photo — the same size as the moon placeholder — and
   * the word «Забронировано» for the screen reader.
   */
  it("D-77: бронь — оверлей с замком на фото и слово для диктора", async () => {
    const { container, render } = mounted();
    await render(
      <WishCard testID="card" title="Плед" reserved reservedLabel="Забронировано" />,
    );

    const photo = container.querySelector<HTMLElement>("[data-testid='card-photo']") as HTMLElement;
    const overlay = container.querySelector<HTMLElement>(
      "[data-testid='card-reserved']",
    ) as HTMLElement;
    expect(overlay).not.toBeNull();
    expect(photo.contains(overlay)).toBe(true);
    expect(overlay.getAttribute("role")).toBe("img");
    expect(overlay.getAttribute("aria-label")).toBe("Забронировано");
    // The lock is a glyph of the overlay, and the plate keeps its text empty.
    expect(overlay.querySelector("svg")).not.toBeNull();
    expect(photo.textContent).toBe("");
  });

  it("без reserved оверлея нет", async () => {
    const { container, render } = mounted();
    await render(<WishCard testID="card" title="Плед" />);

    expect(container.querySelector("[data-testid='card-reserved']")).toBeNull();
  });

  it("без тегов ряда нет", async () => {
    const { container, render } = mounted();
    await render(
      <WishCard
        title="Плед"
        reservation="Забронировал Аня"
      />,
    );

    expect(container.textContent).toBe("ПледЗабронировал Аня");
  });
});
