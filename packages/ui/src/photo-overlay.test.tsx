// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { CircleAlert } from "./icons";
import { PhotoOverlay } from "./photo-overlay";
import { createMount, declarationsFor } from "./test-utils";

const mounted = createMount();

describe("PhotoOverlay: тёмный слой на фото", () => {
  it("слой на всю площадь фото, scrim 40 % и замок размером с луну", async () => {
    const { container, render } = mounted();
    await render(<PhotoOverlay testID="overlay" />);

    const overlay = container.querySelector<HTMLElement>("[data-testid='overlay']") as HTMLElement;
    expect(declarationsFor(overlay, "position").map((one) => one.value)).toContain("absolute");
    for (const side of ["top", "right", "bottom", "left"]) {
      expect(declarationsFor(overlay, side).map((one) => one.value), side).toContain("0px");
    }
    // The layer never takes a press: the card under it stays pressable.
    expect(declarationsFor(overlay, "pointer-events").map((one) => one.value)).toContain("none");

    const scrim = container.querySelector<HTMLElement>("[data-testid='overlay-scrim']") as HTMLElement;
    expect(declarationsFor(scrim, "background-color").map((one) => one.value)).toContain(
      "var(--scrim)",
    );
    expect(declarationsFor(scrim, "opacity").map((one) => one.value)).toContain("0.4");

    const lock = overlay.querySelector("svg");
    expect(lock?.getAttribute("width")).toBe("28");
    expect(lock?.getAttribute("height")).toBe("28");
    expect(lock?.getAttribute("aria-hidden")).toBe("true");
  });

  it("без подписи слой декоративный и скрыт от диктора", async () => {
    const { container, render } = mounted();
    await render(<PhotoOverlay testID="overlay" />);

    const overlay = container.querySelector<HTMLElement>("[data-testid='overlay']") as HTMLElement;
    expect(overlay.getAttribute("aria-hidden")).toBe("true");
    expect(overlay.getAttribute("role")).toBeNull();
    expect(overlay.getAttribute("aria-label")).toBeNull();
  });

  it("с подписью читается словом, без нажатия: роль img, не button", async () => {
    const { container, render } = mounted();
    await render(<PhotoOverlay label="Забронировано" testID="overlay" />);

    const overlay = container.querySelector<HTMLElement>("[data-testid='overlay']") as HTMLElement;
    expect(overlay.getAttribute("role")).toBe("img");
    expect(overlay.getAttribute("aria-label")).toBe("Забронировано");
    expect(overlay.getAttribute("aria-hidden")).toBeNull();
    expect(overlay.getAttribute("tabindex")).toBeNull();
  });

  it("своя иконка вместо замка", async () => {
    const { container, render } = mounted();
    await render(<PhotoOverlay icon={<CircleAlert size={18} />} testID="overlay" />);

    const overlay = container.querySelector<HTMLElement>("[data-testid='overlay']") as HTMLElement;
    expect(overlay.querySelector("svg")?.getAttribute("width")).toBe("18");
    expect(overlay.querySelectorAll("svg")).toHaveLength(1);
  });
});
