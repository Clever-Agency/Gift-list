// @vitest-environment happy-dom
import { act } from "react";
import { describe, expect, it, vi } from "vitest";
import { HeartButton } from "./heart-button";
import { createMount, declarationsFor, stateValues } from "./test-utils";

const mounted = createMount();

describe("HeartButton: сердечко поверх фото", () => {
  it("круглая кнопка 44×44 с именем от диктора и иконкой Heart", async () => {
    const { container, render } = mounted();
    await render(<HeartButton label="Добавить в мой вишлист" testID="heart" />);

    const button = container.querySelector<HTMLElement>("[data-testid='heart']") as HTMLElement;
    expect(button.getAttribute("role")).toBe("button");
    expect(button.getAttribute("aria-label")).toBe("Добавить в мой вишлист");
    expect(declarationsFor(button, "width").map((one) => one.value)).toContain(
      "var(--t-size-touch-target)",
    );
    expect(declarationsFor(button, "height").map((one) => one.value)).toContain(
      "var(--t-size-touch-target)",
    );
    expect(declarationsFor(button, "border-radius").map((one) => one.value)).toContain(
      "var(--t-radius-full)",
    );
    const icon = button.querySelector("svg");
    expect(icon?.getAttribute("width")).toBe("20");
    expect(icon?.getAttribute("aria-hidden")).toBe("true");
  });

  it("подложка: surface на 90 %, полностью на hover, тень карточки", async () => {
    const { container, render } = mounted();
    await render(<HeartButton label="Добавить в мой вишлист" testID="heart" />);

    const plate = container.querySelector<HTMLElement>("[data-testid='heart-plate']") as HTMLElement;
    expect(plate).not.toBeNull();
    const button = plate.parentElement!;
    const glyph = button.querySelector("svg")!.parentElement!;
    expect(getComputedStyle(button).position).toBe("relative");
    expect(getComputedStyle(glyph).zIndex).toBe("1");
    expect(declarationsFor(plate, "background-color").map((one) => one.value)).toContain(
      "var(--surface)",
    );
    expect(stateValues(plate, "base", "opacity")).toContain("0.9");
    expect(declarationsFor(plate, "opacity", true).map((one) => one.value)).toContain("1");
    // The hover belongs to the button: the whole 44 px target answers, not the disc.
    const hoverRules = declarationsFor(plate, "opacity", true);
    expect(hoverRules.length).toBeGreaterThan(0);
    for (const rule of hoverRules) {
      expect(rule.selector).toContain(".t_group_true");
    }
    expect(declarationsFor(plate, "box-shadow").map((one) => one.value).join(" ")).toContain(
      "var(--shadow-card)",
    );
  });

  it("нажатие мышью и Enter вызывают onPress", async () => {
    const onPress = vi.fn();
    const { container, render } = mounted();
    await render(<HeartButton label="Добавить в мой вишлист" onPress={onPress} testID="heart" />);

    const button = container.querySelector<HTMLElement>("[data-testid='heart']") as HTMLElement;
    await act(async () => {
      button.click();
    });
    await act(async () => {
      button.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });
    expect(onPress).toHaveBeenCalledTimes(2);
  });

  /**
   * A web screen passes `pressLink(href)` as `onPress`: it decides from the click
   * whether the app navigates or the browser does. The event must reach it.
   */
  it("onPress получает событие клика, а не только факт нажатия", async () => {
    const onPress = vi.fn(function takeClick(event?: unknown) {
      (event as { preventDefault?: () => void }).preventDefault?.();
    });
    const { container, render } = mounted();
    await render(<HeartButton label="Добавить в мой вишлист" onPress={onPress} testID="heart" />);

    const button = container.querySelector<HTMLElement>("[data-testid='heart']") as HTMLElement;
    const event = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
    await act(async () => {
      button.dispatchEvent(event);
    });

    expect(onPress).toHaveBeenCalledTimes(1);
    const received = onPress.mock.calls[0][0] as MouseEvent;
    expect(received.button).toBe(0);
    expect(received.metaKey).toBe(false);
    expect(typeof received.preventDefault).toBe("function");
    expect(received.defaultPrevented).toBe(true);
    expect(event.defaultPrevented).toBe(true);
  });

  it("кольцо фокуса — $ring 2 px с отступом 2 px, своё у кнопки", async () => {
    const { container, render } = mounted();
    await render(<HeartButton label="Добавить в мой вишлист" testID="heart" />);

    const button = container.querySelector<HTMLElement>("[data-testid='heart']") as HTMLElement;
    expect(stateValues(button, "focus-visible", "outline-color")).toEqual(["var(--ring)"]);
    expect(stateValues(button, "focus-visible", "outline-style")).toEqual(["solid"]);
    expect(stateValues(button, "focus-visible", "outline-width")).toEqual(["2px"]);
    expect(declarationsFor(button, "outline-offset").map((one) => one.value)).toEqual(["2px"]);
  });

  it("с href кнопка становится настоящей ссылкой", async () => {
    const { container, render } = mounted();
    await render(
      <HeartButton label="Добавить в мой вишлист" href="/gifts/new?from=item-1" testID="heart" />,
    );

    const link = container.querySelector<HTMLElement>("[data-testid='heart']") as HTMLElement;
    expect(link.tagName).toBe("A");
    expect(link.getAttribute("href")).toBe("/gifts/new?from=item-1");
    expect(link.getAttribute("role")).toBe("link");
    // p. 25: an anchor-button shows no browser underline or link colour.
    expect(declarationsFor(link, "text-decoration-line").map((one) => one.value)).toContain(
      "none",
    );
    expect(declarationsFor(link, "color").map((one) => one.value)).toContain("inherit");
  });
});
