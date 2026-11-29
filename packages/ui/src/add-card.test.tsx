// @vitest-environment happy-dom
import { act } from "react";
import { describe, expect, it, vi } from "vitest";
import { AddCard } from "./add-card";
import { createMount, declarationsFor, stateValues } from "./test-utils";

const mounted = createMount();

describe("AddCard: карточка «+» в сетке желаний", () => {
  it("элемент списка, кнопка с именем и подписью под плиткой", async () => {
    const { container, render } = mounted();
    await render(<AddCard label="Добавить желание" testID="add" />);

    const card = container.querySelector<HTMLElement>("[data-testid='add']") as HTMLElement;
    expect(card.getAttribute("role")).toBe("listitem");
    const button = card.querySelector<HTMLElement>("[role='button']") as HTMLElement;
    expect(button).not.toBeNull();
    expect(button.getAttribute("aria-label")).toBe("Добавить желание");
    expect(button.textContent).toBe("Добавить желание");
    expect(button.querySelector("svg")).not.toBeNull();
  });

  it("плитка 4:5 с пунктирной рамкой border-strong, на hover — foreground", async () => {
    const { container, render } = mounted();
    await render(<AddCard label="Добавить желание" testID="add" />);

    const plate = container.querySelector<HTMLElement>("[data-testid='add-plate']") as HTMLElement;
    expect(plate).not.toBeNull();
    const ratio = declarationsFor(plate, "aspect-ratio").map((one) => one.value).join(" ");
    expect(ratio).toMatch(/0\.8|4\s*\/\s*5/);
    expect(declarationsFor(plate, "border-style").map((one) => one.value)).toContain("dashed");
    expect(declarationsFor(plate, "border-width").map((one) => one.value)).toContain("2px");
    expect(declarationsFor(plate, "border-color").map((one) => one.value)).toContain(
      "var(--border-strong)",
    );
    expect(declarationsFor(plate, "border-color", true).map((one) => one.value)).toContain(
      "var(--foreground)",
    );
    // Hover belongs to the whole card, not only to the dashed plate.
    for (const rule of declarationsFor(plate, "border-color", true)) {
      expect(rule.selector).toContain(".t_group_true");
    }
    expect(declarationsFor(plate, "border-radius").map((one) => one.value)).toContain(
      "var(--t-radius-lg)",
    );
  });

  it("нажатие мышью и Enter открывают форму", async () => {
    const onPress = vi.fn();
    const { container, render } = mounted();
    await render(<AddCard label="Добавить желание" onPress={onPress} testID="add" />);

    const button = container.querySelector<HTMLElement>("[role='button']") as HTMLElement;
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
    await render(<AddCard label="Добавить желание" onPress={onPress} testID="add" />);

    const button = container.querySelector<HTMLElement>("[role='button']") as HTMLElement;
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

  it("кольцо фокуса не обрезается: $ring 2 px с отступом 2 px", async () => {
    const { container, render } = mounted();
    await render(<AddCard label="Добавить желание" testID="add" />);

    const button = container.querySelector<HTMLElement>("[role='button']") as HTMLElement;
    expect(stateValues(button, "focus-visible", "outline-width")).toEqual(["2px"]);
    expect(stateValues(button, "focus-visible", "outline-color")).toEqual(["var(--ring)"]);
    expect(declarationsFor(button, "outline-offset").map((one) => one.value)).toEqual(["2px"]);
  });

  it("с href карточка — настоящая ссылка, role listitem остаётся у ячейки", async () => {
    const { container, render } = mounted();
    await render(<AddCard label="Добавить желание" href="/gifts/new" testID="add" />);

    const card = container.querySelector<HTMLElement>("[data-testid='add']") as HTMLElement;
    expect(card.getAttribute("role")).toBe("listitem");
    const link = card.querySelector<HTMLElement>("a") as HTMLElement;
    expect(link).not.toBeNull();
    expect(link.tagName).toBe("A");
    expect(link.getAttribute("href")).toBe("/gifts/new");
    expect(link.getAttribute("role")).toBe("link");
    // p. 25: an anchor-button shows no browser underline or link colour.
    expect(declarationsFor(link, "text-decoration-line").map((one) => one.value)).toContain(
      "none",
    );
    expect(declarationsFor(link, "color").map((one) => one.value)).toContain("inherit");
  });
});
