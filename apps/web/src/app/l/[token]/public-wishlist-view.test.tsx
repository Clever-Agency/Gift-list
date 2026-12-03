import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createGiftListConfig, GiftListProvider } from "@gift-list/ui";
import { AUTHOR_MAILTO, formatPrice, type GiftCard } from "@gift-list/contracts";
import styles from "@/components/public-page-frame.module.css";
import { PublicWishlistView, type PublicWishlistData } from "./public-wishlist-view";

const config = createGiftListConfig({
  body: "var(--font-sans)",
  heading: "var(--font-heading)",
});

function card(overrides: Partial<GiftCard> & Pick<GiftCard, "id" | "title">): GiftCard {
  return {
    description: null,
    priceAmount: null,
    priceCurrency: null,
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

function render(
  view: PublicWishlistData,
  listPath: string | null = "/l/tok-1",
  wishlistPath: string | null = "/wishlist/tok-1",
) {
  return renderToString(
    <GiftListProvider config={config}>
      <PublicWishlistView
        view={view}
        locale="ru"
        listPath={listPath}
        wishlistPath={wishlistPath}
      />
    </GiftListProvider>,
  );
}

const owner = { displayName: "Анна", nick: "anna" };

/** L8: a page has exactly one level-1 heading. */
function levelOneHeadings(html: string): number {
  return html.match(/aria-level="1"/g)?.length ?? 0;
}

/** The opening tag of the first anchor with `needle` in its attributes. */
function anchorOf(html: string, needle: string): string {
  const at = html.indexOf(needle);
  expect(at, needle).toBeGreaterThan(-1);
  return html.slice(html.lastIndexOf("<a", at), html.indexOf(">", at) + 1);
}

describe("PublicWishlistView: link page HTML", () => {
  it("renders the owner as the heading, the nick, PUBLIC cards and their CSS on the server", () => {
    const html = render({
      kind: "gifts",
      owner,
      gifts: [
        card({
          id: "g-open",
          title: "Плед",
          priceAmount: 250000,
          priceCurrency: "RUB",
          tags: [{ catalogId: "t1", label: "мечта" }],
        }),
      ],
    });

    expect(levelOneHeadings(html)).toBe(1);
    expect(html).toContain("Анна");
    expect(html).toContain("@anna");
    expect(html).toContain("Сделано с любовью командой cleverAgency");
    expect(html).toContain(`href="${AUTHOR_MAILTO}"`);
    expect(html).toContain("Написать в техподдержку");
    expect(html).toContain('role="contentinfo"');
    expect(html).toContain("Плед");
    expect(html).toContain("мечта");
    // D-77: an open wish is never labelled.
    expect(html).not.toContain("Открыт");
    // The shared shell: the skip link first, the one main landmark with its id.
    expect(html.indexOf('href="#main-content"')).toBeLessThan(html.indexOf("<main"));
    expect(html).toContain('href="#main-content"');
    expect(html.match(/<main/g)).toHaveLength(1);
    expect(html).toContain('id="main-content"');
    expect(html).toContain('tabindex="-1"');
    // No visibility chip and no hidden count on the public page.
    expect(html).not.toContain("Видимость");
    expect(html).not.toContain("Секрет");
    // Tamagui CSS is part of this server render, not a client-only shell.
    expect(html).toContain("<style");
    expect(html).toContain("--primary");
  });

  it("делает имя дарителя ссылкой на его профиль и не вкладывает её в кнопку", () => {
    const html = render({
      kind: "gifts",
      owner,
      gifts: [
        card({
          id: "g-reserved",
          title: "Свитер",
          status: "RESERVED",
          reservedBy: { id: "u2", nick: "oleg", displayName: "Олег" },
          reservationLabel: "BOUGHT",
        }),
      ],
    });

    expect(html).toContain("Берёт");
    expect(html).toContain('href="/u/oleg"');
    expect(html).toContain("Олег");
    // CLE-135: the raw `<a>` around `LinkText` takes the shared keyboard focus ring.
    expect(anchorOf(html, 'href="/u/oleg"')).toContain(styles.link);
    // Story 5.5/5.7: the guest also sees the stage «Куплено» of the reservation.
    expect(html).toContain("Куплено");
    // The name link is a sibling of the card link, never its content: the card
    // anchor closes before the profile link starts.
    const cardStart = html.indexOf('href="/l/tok-1/g-reserved"');
    const cardEnd = html.indexOf("</a>", cardStart);
    expect(cardStart).toBeGreaterThan(-1);
    expect(cardEnd).toBeGreaterThan(cardStart);
    expect(html.slice(cardStart, cardEnd)).not.toContain('href="/u/oleg"');
    expect(html.indexOf('href="/u/oleg"')).toBeGreaterThan(cardEnd);
  });

  it("карточка — ссылка на страницу одного желания, а не на диалог", () => {
    const html = render({
      kind: "gifts",
      owner,
      gifts: [
        card({ id: "g-open", title: "Плед" }),
        card({ id: "g-two", title: "Свитер" }),
      ],
    });

    expect(html).toContain('href="/l/tok-1/g-open"');
    expect(html).toContain('href="/l/tok-1/g-two"');
    expect(html).toContain('aria-label="Плед"');
    // T4.5 / D-63: no detail dialog button stays on the link page.
    expect(html).not.toContain('role="button"');
    expect(html).not.toContain("public-wish-detail");
  });

  /**
   * CLE-150: the link page uses the same card, so the photo carries two tag places:
   * five tags read as the first tag and «+4», while the full list stays in the card
   * name for a screen reader.
   */
  it("на карточке ссылки теги свёрнуты в два «места» и «+4» (CLE-150)", () => {
    const html = render({
      kind: "gifts",
      owner,
      gifts: [
        card({
          id: "g-open",
          title: "Плед",
          tags: [
            { catalogId: "t1", label: "мечта" },
            { catalogId: "t2", label: "нужно сейчас" },
            { catalogId: "t3", label: "для дома" },
            { catalogId: "t4", label: "когда-нибудь" },
            { catalogId: "t5", label: "на праздник" },
          ],
        }),
      ],
    });

    expect(html).toContain(">мечта<");
    expect(html).toContain(">+4<");
    expect(html).not.toContain(">нужно сейчас<");
    expect(html).not.toContain(">для дома<");
    // The hidden tags stay in the accessible name of the card.
    expect(html).toContain("мечта, нужно сейчас, для дома, когда-нибудь, на праздник");
  });

  it("называет карточку полной фразой: название, цена, статус и все теги (CLE-135)", () => {
    const html = render({
      kind: "gifts",
      owner,
      gifts: [
        card({
          id: "g-open",
          title: "Плед",
          priceAmount: 250000,
          priceCurrency: "RUB",
          tags: [
            { catalogId: "t1", label: "мечта" },
            { catalogId: "t2", label: "для дома" },
          ],
        }),
        card({ id: "g-reserved", title: "Свитер", status: "RESERVED" }),
      ],
    });

    expect(html).toContain(
      `aria-label="Плед, ${formatPrice(250000, "RUB", "ru")}, мечта, для дома"`,
    );
    // D-77: a reserved wish is marked by the lock, and its word — «Забронировано» —
    // joins the card phrase and names the overlay for the screen reader.
    expect(html).toContain('aria-label="Свитер, Забронировано"');
    expect(html).toContain('aria-label="Забронировано"');
    // The old text pill of the status is not on the card any more.
    expect(html).not.toContain(">Забронирован<");
  });

  /**
   * D-76: the card carries the two-line description; the full note and the link wait
   * on the wish page. The clamp itself is a CSS style of the shared card.
   */
  it("показывает описание карточки, обрезанное двумя строками (D-76)", () => {
    const html = render({
      kind: "gifts",
      owner,
      gifts: [
        card({
          id: "g-open",
          title: "Плед",
          description:
            "Очень длинное описание подарка на несколько строк: чем он хорош и как его будут беречь",
        }),
      ],
    });

    expect(html).toContain("Очень длинное описание подарка");
  });

  it("не показывает имени дарителя, когда сервер его не прислал", () => {
    const html = render({
      kind: "gifts",
      owner,
      gifts: [card({ id: "g-reserved", title: "Свитер", status: "RESERVED" })],
    });

    expect(html).not.toContain("Берёт");
    expect(html).not.toContain('href="/u/');
  });

  /**
   * Story 5.7 / «Подписи брони»: the stage «Подарено» is visible to other guests
   * even when the holder hid their name; the toggle only hides the name.
   */
  it("показывает этап «Подарено» без имени, когда даритель его скрыл", () => {
    const html = render({
      kind: "gifts",
      owner,
      gifts: [
        card({
          id: "g-given",
          title: "Свитер",
          status: "RESERVED",
          reservationLabel: "GIVEN",
        }),
      ],
    });

    expect(html).toContain("Подарено");
    expect(html).not.toContain("Берёт");
    expect(html).not.toContain('href="/u/');
  });

  it("links «Куплю сам» only for a SINGLE and OPEN wish, relative to the SPA", () => {
    const html = render({
      kind: "gifts",
      owner,
      gifts: [
        card({ id: "g-open", title: "Плед", quantity: "SINGLE", status: "OPEN" }),
        card({ id: "g-unlimited", title: "Свитер", quantity: "UNLIMITED", status: "OPEN" }),
        card({ id: "g-reserved", title: "Наушники", quantity: "SINGLE", status: "RESERVED" }),
      ],
    });

    expect(html).toContain(
      'href="/wishlist/tok-1?reserve=g-open&amp;title=%D0%9F%D0%BB%D0%B5%D0%B4"',
    );
    expect(html).toContain('aria-label="Куплю сам: Плед"');
    // CLE-135: «Куплю сам» is a raw `<a>` and gets the shared focus ring as well.
    expect(anchorOf(html, 'href="/wishlist/tok-1?reserve=g-open')).toContain(styles.link);
    expect(html).not.toContain("Куплю сам: Свитер");
    expect(html).not.toContain("Куплю сам: Наушники");
    expect(html).not.toContain('href="http');
    expect(html).not.toContain('href="//');
  });

  it("uses the exact empty phrase, not a closed-list phrase", () => {
    const html = render({ kind: "gifts", owner, gifts: [] });

    expect(html).toContain("Пока нет открытых желаний");
    expect(html).not.toContain("закрыт");
    expect(html).not.toContain("не найден");
    // The footer is the same full one in the empty state.
    expect(html).toContain(`href="${AUTHOR_MAILTO}"`);
    expect(html).toContain("Написать в техподдержку");
  });
});
