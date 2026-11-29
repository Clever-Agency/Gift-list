// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { Screen } from "./layout";
import { Text } from "./text";
import { createMount, declarationsFor } from "./test-utils";

/**
 * `Screen` is the page frame of every screen — the Expo screens and the Next
 * pages alike (`DESIGN.md` → Звёздный фон, D-87, CLE-158, П10.4). The test
 * checks the contract the field needs: the decorative layer is present under
 * the content, hidden from the reader, ignores presses, the content stays in a
 * positioned layer above it, a form can dim the field (`subtle`) and the admin
 * shell can turn it off entirely.
 */

const mounted = createMount();

function starfield(container: HTMLElement): HTMLElement | null {
  return container.querySelector<HTMLElement>("[data-testid='starfield-background']");
}

function starfieldOf(container: HTMLElement): HTMLElement {
  const node = starfield(container);
  if (!node) throw new Error("The starfield root is not rendered");
  return node;
}

/** The content layer is the sibling right after the decorative field. */
function contentLayer(container: HTMLElement): HTMLElement {
  const next = starfieldOf(container).nextElementSibling;
  if (!(next instanceof HTMLElement)) throw new Error("The content layer is not rendered");
  return next;
}

/** The first twinkle group of the field: its background stack encodes intensity. */
function firstTwinkle(container: HTMLElement): HTMLElement {
  const node = container.querySelector<HTMLElement>("[data-starfield-twinkle='0-0']");
  if (!node) throw new Error("The first twinkle group is not rendered");
  return node;
}

describe("Screen: звёздный фон в каркасе страницы", () => {
  it("рисует декоративный слой под контентом: скрыт от диктора и без нажатий", async () => {
    const { container, render } = mounted();
    await render(
      <Screen>
        <Text>Содержимое экрана</Text>
      </Screen>,
    );

    const field = starfieldOf(container);
    expect(field.getAttribute("aria-hidden")).toBe("true");
    expect(field.style.pointerEvents).toBe("none");
    expect(field.style.position).toBe("fixed");
    expect(container.textContent).toContain("Содержимое экрана");
  });

  it("держит контент в своём слое выше фона", async () => {
    const { container, render } = mounted();
    await render(
      <Screen>
        <Text>Содержимое</Text>
      </Screen>,
    );

    const layer = contentLayer(container);
    expect(declarationsFor(layer, "position").map((one) => one.value)).toContain("relative");
    expect(declarationsFor(layer, "z-index").map((one) => one.value)).toContain("1");
    // The only `main`/heading of the page is still the screen's own content.
    expect(container.querySelectorAll("main")).toHaveLength(0);
    expect(layer.textContent).toContain("Содержимое");
  });

  it("форма приглушает поле: `subtle` меняет прозрачность звёзд", async () => {
    const { container, render } = mounted();
    await render(
      <Screen>
        <Text>Полное поле</Text>
      </Screen>,
    );
    const full = firstTwinkle(container).style.backgroundImage;

    await render(
      <Screen starfieldIntensity="subtle">
        <Text>Форма</Text>
      </Screen>,
    );
    const subtle = firstTwinkle(container).style.backgroundImage;

    expect(full).not.toBe("");
    expect(subtle).not.toBe("");
    expect(subtle).not.toBe(full);
  });

  it("админка отключает поле пропом `starfield={false}`", async () => {
    const { container, render } = mounted();
    await render(
      <Screen starfield={false} minHeight="100vh">
        <Text>Админка</Text>
      </Screen>,
    );

    expect(starfield(container)).toBeNull();
    expect(container.textContent).toContain("Админка");
  });

  it("имя компонента для React DevTools", () => {
    expect(Screen.displayName).toBe("Screen");
  });
});
