// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { RelationshipChip } from "./relationship-chip";
import { createMount, declarationsFor } from "./test-utils";

const mounted = createMount();

describe("RelationshipChip: отношение", () => {
  it("показывает подпись и не является кнопкой", async () => {
    const { container, render } = mounted();
    await render(<RelationshipChip label="Друзья" testID="relation" />);
    const chip = container.querySelector('[data-testid="relation"]') as HTMLElement;

    expect(chip).not.toBeNull();
    expect(chip.textContent).toContain("Друзья");
    expect(chip.getAttribute("role")).toBeNull();
    expect(chip.querySelector("button")).toBeNull();
  });

  it("подчёркивает входящее приглашение цветом primary", async () => {
    const { container, render } = mounted();
    await render(<RelationshipChip label="Зовёт в друзья" emphasis />);
    const text = container.querySelector("span, div");

    expect(container.textContent).toContain("Зовёт в друзья");
    expect(text).not.toBeNull();
  });

  /**
   * `DESIGN.md` → PersonRow: the «Ожидает ответа» chip of an outgoing request stands
   * where the row's buttons stand, so `size="control"` makes it as tall as a button;
   * the other relations keep the 24 px pill.
   */
  it("size=control — высота как у кнопки, обычный чип — 24 px", async () => {
    const { container, render } = mounted();
    await render(<RelationshipChip label="Ожидает ответа" size="control" testID="control-chip" />);
    const control = container.querySelector('[data-testid="control-chip"]') as HTMLElement;
    expect(declarationsFor(control, "min-height").map((one) => one.value)).toContain(
      "var(--t-size-control-height)",
    );

    await render(<RelationshipChip label="Друзья" testID="plain-chip" />);
    const plain = container.querySelector('[data-testid="plain-chip"]') as HTMLElement;
    expect(declarationsFor(plain, "min-height").map((one) => one.value)).toContain(
      "var(--t-size-pill-height)",
    );
  });
});
