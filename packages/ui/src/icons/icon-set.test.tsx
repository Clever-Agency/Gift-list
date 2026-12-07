// @vitest-environment happy-dom
import type { JSX } from "react";
import { describe, expect, it } from "vitest";
import { createMount } from "../test-utils";
import { ArrowLeft } from "./ArrowLeft";
import { ChevronRight } from "./ChevronRight";
import { Home } from "./Home";
import { Lock } from "./Lock";
import { Mail } from "./Mail";
import { MailOpen } from "./MailOpen";
import { MoreVertical } from "./MoreVertical";
import { Plus } from "./Plus";
import { Settings } from "./Settings";

const mounted = createMount();

type IconComponent = (props: { size?: number; color?: string; testID?: string }) => JSX.Element;

/** The glyphs of the UI-review set (`Story 1.11`), drawn like the older `icons/*`. */
const ICONS: Array<[string, IconComponent]> = [
  ["ArrowLeft", ArrowLeft],
  ["ChevronRight", ChevronRight],
  ["Home", Home],
  ["Lock", Lock],
  ["Mail", Mail],
  ["MailOpen", MailOpen],
  ["MoreVertical", MoreVertical],
  ["Plus", Plus],
  ["Settings", Settings],
];

describe("Новые иконки: SVG по образцу icons/*", () => {
  it.each(ICONS)("%s: штрих и размер, декоративная для диктора", async (name, Icon) => {
    const { container, render } = mounted();
    await render(<Icon color="#2B3A7A" size={20} testID="icon" />);

    const svg = container.querySelector<SVGElement>("[data-testid='icon']") as SVGElement;
    expect(svg, name).not.toBeNull();
    expect(svg.getAttribute("stroke")).toBe("#2B3A7A");
    expect(svg.getAttribute("width")).toBe("20");
    expect(svg.getAttribute("height")).toBe("20");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.getAttribute("focusable")).toBe("false");
    // At least one glyph part carries the colour on its own: `currentColor` on the
    // root is not inherited by a stroke attribute.
    const parts = Array.from(svg.querySelectorAll("path, rect, circle, polygon, line"));
    expect(parts.length, name).toBeGreaterThan(0);
    for (const part of parts) {
      expect(part.getAttribute("stroke"), name).toBe("#2B3A7A");
    }
  });

  it("без color иконка берёт currentColor и размер 24", async () => {
    const { container, render } = mounted();
    await render(<Lock />);

    const svg = container.querySelector("svg");
    expect(svg?.getAttribute("stroke")).toBe("currentColor");
    expect(svg?.getAttribute("width")).toBe("24");
  });
});
