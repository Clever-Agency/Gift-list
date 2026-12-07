// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { GRID_COLUMNS, gridTemplateColumns } from "./grid";
import { LoadingCards } from "./loading-cards";
import { createMount } from "./test-utils";

const mounted = createMount();

/**
 * The declarations of `property` the element's class gets, with the exact `@media`
 * text of their rule (`packages/ui/src/test-utils.tsx` drops media rules; here the
 * media is the thing under test).
 */
function mediaRulesFor(
  element: Element,
  property: string,
): { media: string | null; value: string }[] {
  const classes = Array.from(element.classList);
  const out: { media: string | null; value: string }[] = [];

  function collect(cssText: string, media: string | null) {
    for (const [, selector, body] of cssText.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!classes.some((name) => selector.includes(`.${name}`))) continue;
      for (const [, name, value] of body.matchAll(/([\w-]+)\s*:\s*([^;]+);/g)) {
        if (name === property) out.push({ media, value: value.trim() });
      }
    }
  }

  for (const sheet of Array.from(document.styleSheets)) {
    for (const rule of Array.from(sheet.cssRules)) {
      const media = rule as CSSRule & { media?: { mediaText: string }; cssRules?: CSSRuleList };
      if (media.media && media.cssRules) {
        for (const inner of Array.from(media.cssRules)) {
          collect(inner.cssText, media.media.mediaText);
        }
        continue;
      }
      collect(rule.cssText, null);
    }
  }
  return out;
}

describe("LoadingCards", () => {
  it("одна живая область «идёт загрузка» с подписью и тремя скелетонами", async () => {
    const { container, render } = mounted();
    await render(<LoadingCards label="Загружаем вишлист" testID="wishlist-loading" width={280} />);

    const region = container.querySelector<HTMLElement>('[data-testid="wishlist-loading"]');
    expect(region).not.toBeNull();
    expect(region?.getAttribute("role")).toBe("status");
    expect(region?.getAttribute("aria-busy")).toBe("true");
    expect(region?.getAttribute("aria-label")).toBe("Загружаем вишлист");
    expect(container.querySelectorAll('[data-testid="wish-card-skeleton"]')).toHaveLength(3);
  });

  it("count задаёт число скелетонов, а testID по умолчанию стабилен", async () => {
    const { container, render } = mounted();
    await render(<LoadingCards label="Загружаем желание" count={1} />);

    const region = container.querySelector<HTMLElement>('[data-testid="loading-cards"]');
    expect(region).not.toBeNull();
    expect(region?.getAttribute("aria-label")).toBe("Загружаем желание");
    expect(container.querySelectorAll('[data-testid="wish-card-skeleton"]')).toHaveLength(1);
  });

  /**
   * D-84 п. 18: the skeleton list stands in the same CSS grid as the cards. The
   * object `{ default, expanded }` must become a real `@media (min-width: 1024px)`
   * rule, not the string `[object Object]` (the card-grid test checks the same
   * object from `apps/mobile`).
   */
  it("скелетоны — CSS-сетка: repeat(2) и @media (min-width: 1024px) — repeat(3)", async () => {
    const { container, render } = mounted();
    await render(<LoadingCards label="Загружаем вишлист" width="100%" />);

    const region = container.querySelector<HTMLElement>('[data-testid="loading-cards"]');
    const rules = mediaRulesFor(region as Element, "grid-template-columns");

    expect(rules.find((rule) => rule.media === null)?.value).toBe(
      gridTemplateColumns(GRID_COLUMNS.compact),
    );
    expect(rules.find((rule) => rule.media === "(min-width: 1024px)")?.value).toBe(
      gridTemplateColumns(GRID_COLUMNS.wide),
    );
    expect(rules.map((rule) => rule.value).join(" ")).not.toContain("[object Object]");
    expect(container.innerHTML).not.toContain("[object Object]");
  });

  it("один скелетон — одна колонка на всю ширину, без медиа-точек", async () => {
    const { container, render } = mounted();
    await render(<LoadingCards label="Загружаем желание" count={1} width="100%" />);

    const region = container.querySelector<HTMLElement>('[data-testid="loading-cards"]');
    const rules = mediaRulesFor(region as Element, "grid-template-columns");

    expect(rules).toHaveLength(1);
    expect(rules[0].media).toBeNull();
    expect(rules[0].value).toBe("minmax(0, 1fr)");
  });
});
