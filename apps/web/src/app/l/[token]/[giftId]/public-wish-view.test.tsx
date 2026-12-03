import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createGiftListConfig, GiftListProvider } from "@gift-list/ui";
import { AUTHOR_MAILTO, formatPrice, type GiftCard } from "@gift-list/contracts";
import styles from "@/components/public-page-frame.module.css";
import { PublicWishView, type PublicWishData } from "./public-wish-view";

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

const owner = { displayName: "Анна", nick: "anna" };

function view(overrides: Partial<GiftCard> = {}): PublicWishData {
  return {
    owner,
    gift: card({
      id: "g-open",
      title: "Плед",
      description: "Тёплый, цвет — овсяный.",
      priceAmount: 250000,
      priceCurrency: "RUB",
      linkUrl: "https://shop.example/pled",
      tags: [{ catalogId: "home", label: "Дом" }],
      ...overrides,
    }),
  };
}

function render(
  data: PublicWishData,
  listPath: string | null = "/l/tok-1",
  wishlistPath: string | null = "/wishlist/tok-1",
): string {
  return renderToString(
    <GiftListProvider config={config}>
      <PublicWishView
        view={data}
        locale="ru"
        listPath={listPath}
        wishlistPath={wishlistPath}
      />
    </GiftListProvider>,
  );
}

/** The opening tag of the first anchor with `needle` in its attributes. */
function anchorOf(html: string, needle: string): string {
  const at = html.indexOf(needle);
  expect(at, needle).toBeGreaterThan(-1);
  return html.slice(html.lastIndexOf("<a", at), html.indexOf(">", at) + 1);
}

describe("PublicWishView: страница желания по ссылке", () => {
  it("показывает разрешённые поля, владельца и одну «Назад к списку»", () => {
    const html = render(view());

    expect(html.match(/aria-level="1"/g) ?? []).toHaveLength(1);
    expect(html).toContain("Плед");
    expect(html).toContain("Анна");
    expect(html).toContain("@anna");
    expect(html).toContain("Тёплый, цвет — овсяный.");
    expect(html).toContain(formatPrice(250000, "RUB", "ru"));
    expect(html).toContain("https://shop.example/pled");
    // D-77: an open wish is not labelled on the page either.
    expect(html).not.toContain("Открыт");
    expect(html).toContain("Дом");
    expect(html).toContain('href="/l/tok-1"');
    expect(html).toContain("Назад к списку");
    // The shared public shell, as on /l: one main landmark and the full footer.
    expect(html.match(/<main/g)).toHaveLength(1);
    expect(html).toContain('href="#main-content"');
    expect(html.indexOf('href="#main-content"')).toBeLessThan(html.indexOf("<main"));
    expect(html).toContain(`href="${AUTHOR_MAILTO}"`);
    expect(html).toContain("Написать в техподдержку");
    // CLE-135: the back link is a raw `<a>` and takes the shared focus ring.
    expect(anchorOf(html, 'href="/l/tok-1"')).toContain(styles.link);
  });

  /**
   * D-76: the page opens with the photo plate — the card's stand-in while a wish has
   * no picture — and every tag stands under it, before the title.
   */
  it("сверху фото-заглушка, под ней все теги, затем название (D-76)", () => {
    const html = render(view());

    const photo = html.indexOf('data-testid="wish-photo"');
    const tag = html.indexOf(">Дом<");
    const heading = html.indexOf('aria-level="1"');
    expect(photo).toBeGreaterThan(-1);
    expect(tag).toBeGreaterThan(photo);
    expect(heading).toBeGreaterThan(tag);
  });

  /**
   * D-77: a closed wish spells «Получен» out; a reserved one is marked by the lock of
   * `PhotoOverlay` over the photo — the same mark as on the card — and keeps no text
   * pill, because the picture carries the state.
   */
  it("особый статус: «Получен» плашкой, бронь — замком на фото (D-77)", () => {
    expect(render(view({ status: "CLOSED" }))).toContain("Получен");

    const reserved = render(view({ status: "RESERVED" }));
    expect(reserved).toContain('data-testid="wish-photo-reserved"');
    expect(reserved).toContain('aria-label="Забронировано"');
    expect(reserved).not.toContain(">Забронирован<");
    expect(reserved).not.toContain("Открыт");
  });

  /**
   * CLE-150: the wish page shows every tag under the photo — the «+N» collapse is
   * only for a card, so a long list is never hidden here.
   */
  it("показывает все теги развёрнуто, без «+N» (CLE-150)", () => {
    const html = render(
      view({
        tags: [
          { catalogId: "t1", label: "мечта" },
          { catalogId: "t2", label: "нужно сейчас" },
          { catalogId: "t3", label: "для дома" },
          { catalogId: "t4", label: "когда-нибудь" },
          { catalogId: "t5", label: "на праздник" },
        ],
      }),
    );

    for (const label of ["мечта", "нужно сейчас", "для дома", "когда-нибудь", "на праздник"]) {
      expect(html).toContain(`>${label}<`);
    }
    expect(html).not.toContain(">+4<");
  });

  it("ведёт «Куплю сам» в приложение с возвратом к списку, только для единичного открытого", () => {
    const html = render(view());

    expect(html).toContain(
      'href="/wishlist/tok-1?reserve=g-open&amp;title=%D0%9F%D0%BB%D0%B5%D0%B4"',
    );
    expect(html).toContain('aria-label="Куплю сам: Плед"');
    // CLE-135: the raw `<a>` wrapper of «Куплю сам» takes the focus ring too.
    expect(anchorOf(html, 'href="/wishlist/tok-1?reserve=g-open')).toContain(styles.link);
  });

  it("не даёт «Куплю сам» подаренному, забронированному и безграничному желанию", () => {
    for (const overrides of [
      { status: "RESERVED" as const },
      { status: "CLOSED" as const },
      { quantity: "UNLIMITED" as const },
    ]) {
      const html = render(view(overrides));

      expect(html).not.toContain("Куплю сам");
    }
  });

  it("делает имя держателя ссылкой на профиль", () => {
    const html = render(
      view({
        status: "RESERVED",
        reservedBy: { id: "u2", nick: "oleg", displayName: "Олег" },
        reservationLabel: "BOUGHT",
      }),
    );

    expect(html).toContain("Берёт");
    expect(html).toContain('href="/u/oleg"');
    expect(html).toContain("Олег");
    // CLE-135: the holder's raw `<a>` gets the shared focus ring.
    expect(anchorOf(html, 'href="/u/oleg"')).toContain(styles.link);
    // D-77: the booked wish wears the lock, not a text pill.
    expect(html).toContain('data-testid="wish-photo-reserved"');
    // Story 5.5/5.7: the page also names the stage «Куплено» of the reservation.
    expect(html).toContain("Куплено");
    // The name link is not nested in the «Куплю сам» link of another wish.
    expect(html.indexOf('href="/u/oleg"')).toBeGreaterThan(html.indexOf("Берёт"));
  });

  it("не показывает полей сверх разрешённого ссылкой: ни видимости, ни архива, ни срока", () => {
    const html = render(
      view({
        visibility: "SECRET",
        archivedAt: "2026-11-01T00:00:00.000Z",
        expiresOn: "2026-12-31",
      }),
    );

    expect(html).not.toContain("Секрет");
    expect(html).not.toContain("Кто видит");
    expect(html).not.toContain("Видимость");
    expect(html).not.toContain("В архиве");
    expect(html).not.toContain("Актуально до");
    expect(html).not.toContain("Сколько раз можно дарить");
    expect(html).not.toContain("31.12.2026");
  });

  it("не рисует ссылку назад и кнопку брони на кривом сегменте", () => {
    const html = render(view(), null, null);

    expect(html).not.toContain("Назад к списку");
    expect(html).not.toContain("Куплю сам");
    expect(html).not.toContain('href="/l/');
  });
});
