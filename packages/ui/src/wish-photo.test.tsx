// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { createMount, declarationsFor } from "./test-utils";
import { WishPhoto } from "./wish-photo";

const mounted = createMount();

/**
 * The `aspect-ratio` rules of the element with their `@media` text. `declarationsFor`
 * of `test-utils` keeps only hover media (it tests states), so the responsive clause
 * of the plate is read here from the CSS Tamagui actually generated.
 */
function aspectRules(element: Element): { media: string | null; value: string }[] {
  const classes = Array.from(element.classList);
  const out: { media: string | null; value: string }[] = [];

  function collect(cssText: string, media: string | null) {
    for (const [, selector, body] of cssText.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!classes.some((name) => selector.includes(`.${name}`))) continue;
      for (const [, name, value] of body.matchAll(/([\w-]+)\s*:\s*([^;]+);/g)) {
        if (name === "aspect-ratio") out.push({ media, value: value.trim() });
      }
    }
  }

  for (const sheet of Array.from(document.styleSheets)) {
    for (const rule of Array.from(sheet.cssRules)) {
      const media = rule as CSSRule & { media?: { mediaText: string }; cssRules?: CSSRuleList };
      if (media.media && media.cssRules) {
        for (const inner of Array.from(media.cssRules)) collect(inner.cssText, media.media.mediaText);
        continue;
      }
      collect(rule.cssText, null);
    }
  }
  return out;
}

describe("WishPhoto: фото страницы желания", () => {
  it("плитка 4:5 на телефоне и 16:9 от medium, со скруглением, тенью и заглушкой", async () => {
    const { container, render } = mounted();
    await render(<WishPhoto title="Плед" testID="photo" />);

    const plate = container.querySelector<HTMLElement>("[data-testid='photo']") as HTMLElement;
    const rules = aspectRules(plate);
    expect(rules.find((rule) => rule.media === null)?.value).toMatch(/0\.8|4\s*\/\s*5/);
    const wide = rules.find((rule) => rule.media !== null);
    expect(wide?.media).toBe("(min-width: 600px)");
    expect(wide?.value).toMatch(/1\.77|16\s*\/\s*9/);

    expect(declarationsFor(plate, "border-radius").map((one) => one.value)).toContain(
      "var(--t-radius-lg)",
    );
    expect(declarationsFor(plate, "box-shadow").map((one) => one.value).join(" ")).toContain(
      "var(--shadow-card)",
    );
    // AD-12: the plate is the positioning box of the overlay and clips the picture.
    expect(declarationsFor(plate, "position").map((one) => one.value)).toContain("relative");
    expect(declarationsFor(plate, "overflow").map((one) => one.value)).toContain("hidden");
    // No photo in the contract yet: the calm stand-in with the moon, no text on it.
    expect(plate.querySelector("svg")).not.toBeNull();
    expect(plate.textContent).toBe("");
  });

  it("открытое желание без оверлея, забронированное — замок со словом диктора", async () => {
    const { container, render } = mounted();
    await render(<WishPhoto title="Плед" testID="photo" />);
    expect(container.querySelector("[data-testid='photo-reserved']")).toBeNull();

    await render(<WishPhoto title="Плед" reserved reservedLabel="Забронировано" testID="photo" />);
    const overlay = container.querySelector<HTMLElement>("[data-testid='photo-reserved']");
    expect(overlay?.getAttribute("role")).toBe("img");
    expect(overlay?.getAttribute("aria-label")).toBe("Забронировано");
    expect(overlay?.querySelector("svg")?.getAttribute("width")).toBe("28");
  });

  it("с фото рисуется картинка, а заглушки нет", async () => {
    const { container, render } = mounted();
    await render(<WishPhoto title="Плед" url="https://example.test/pled.png" testID="photo" />);

    const plate = container.querySelector<HTMLElement>("[data-testid='photo']") as HTMLElement;
    expect(plate.querySelector("img")?.getAttribute("src")).toBe("https://example.test/pled.png");
    expect(plate.querySelector("svg")).toBeNull();
  });
});
