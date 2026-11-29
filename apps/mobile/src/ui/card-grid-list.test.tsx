// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { breakpoints, GRID_COLUMNS, spacing, Text, YStack } from "@gift-list/ui";
import { declarationsFor, mediaRulesFor, paintedValue } from "@/test/tamagui-css";
import { CardGridList } from "@/ui/card-grid-list";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: Root;
let container: HTMLDivElement;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  host = createRoot(container);
});

afterEach(async () => {
  await act(async () => host.unmount());
  container.remove();
});

function grid(): HTMLElement {
  const node = container.querySelector<HTMLElement>('[data-testid="grid"]');
  expect(node, "сетка карточек").not.toBeNull();
  return node as HTMLElement;
}

function cards(): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>('[role="listitem"]'));
}

/** The number of tracks in a `grid-template-columns` value (`repeat(N, …)`). */
function columnsOf(value: string | undefined): number | undefined {
  const found = value?.match(/repeat\(\s*(\d+)\s*,/);
  return found == null ? undefined : Number(found[1]);
}

/** The track count the CSS paints at `width`, media rules applied. */
function columnsAt(width: number): number | undefined {
  return columnsOf(paintedValue(grid(), "grid-template-columns", width));
}

async function renderGrid({
  alignStart,
  label,
  count = 7,
}: {
  alignStart?: boolean;
  label?: string;
  count?: number;
} = {}) {
  await act(async () => {
    host.render(
      <CardGridList testID="grid" label={label} alignStart={alignStart}>
        {Array.from({ length: count }, function cardKey(_, index) {
          return (
            <YStack key={index} role="listitem" width="100%">
              <Text>{`Плед ${index + 1}`}</Text>
            </YStack>
          );
        })}
      </CardGridList>,
    );
  });
}

/**
 * `DESIGN.md` → Layout → columns (D-84 п. 18): the one grid of the app is a real CSS
 * grid on the web. The columns are media clauses, every card fills its cell and no
 * pixel width is computed in JS, so a resize cannot make the last card jump.
 */
describe("CardGridList (web): CSS grid", () => {
  it("сетка — роль списка, display: grid и общий gap", async () => {
    await renderGrid();

    expect(grid().getAttribute("role")).toBe("list");
    expect(
      declarationsFor(grid(), "display")
        .map((declaration) => declaration.value)
        .join(" "),
    ).toContain("grid");
    expect(
      declarationsFor(grid(), "gap")
        .map((declaration) => declaration.value)
        .join(" "),
    ).toContain("var(--t-space-grid-gap)");
  });

  /** The list carries its own name when the screen passes one («Идеи подборки»). */
  it("label — доступное имя списка", async () => {
    await renderGrid({ label: "Идеи подборки" });

    expect(grid().getAttribute("aria-label")).toBe("Идеи подборки");

    await act(async () => host.unmount());
    host = createRoot(container);
    await renderGrid();

    expect(grid().getAttribute("aria-label")).toBeNull();
  });

  it("семь карточек — семь элементов списка, каждый на всю ширину ячейки", async () => {    await renderGrid();

    expect(cards()).toHaveLength(7);
    for (const card of cards()) {
      expect(paintedValue(card, "width", 360)).toBe("100%");
    }
  });

  it("колонки — base и один медиа-ключ `expanded`, без других точек", async () => {
    await renderGrid();
    const rules = declarationsFor(grid(), "grid-template-columns");

    expect(rules).toHaveLength(2);
    expect(rules.map((rule) => rule.minWidth)).toContain(null);
    expect(rules.map((rule) => rule.minWidth)).toContain(breakpoints.expanded);
    expect(columnsOf(rules.find((rule) => rule.minWidth === null)?.value)).toBe(
      GRID_COLUMNS.compact,
    );
    expect(columnsOf(rules.find((rule) => rule.minWidth === breakpoints.expanded)?.value)).toBe(
      GRID_COLUMNS.wide,
    );
  });

  /**
   * The object `{ default, expanded }` is the Tamagui media-value syntax, not an
   * animation state: the browser has to receive a real `@media (min-width: 1024px)`
   * rule with the base `repeat(2, …)` value, never the string `[object Object]`.
   */
  it("итоговый CSS: база repeat(2), @media (min-width: 1024px) — repeat(3)", async () => {
    await renderGrid();
    const rules = mediaRulesFor(grid(), "grid-template-columns");

    expect(rules).toHaveLength(2);
    expect(rules.find((rule) => rule.media === null)?.value).toBe(
      "repeat(2, minmax(0, 1fr))",
    );
    expect(rules.find((rule) => rule.media === "(min-width: 1024px)")?.value).toBe(
      "repeat(3, minmax(0, 1fr))",
    );
    expect(rules.map((rule) => rule.value).join(" ")).not.toContain("[object Object]");
  });

  it("нигде в разметке и CSS нет [object Object]", async () => {
    await renderGrid();

    expect(container.innerHTML).not.toContain("[object Object]");
    const css = Array.from(document.styleSheets)
      .map((sheet) =>
        Array.from(sheet.cssRules)
          .map((rule) => rule.cssText)
          .join("\n"),
      )
      .join("\n");
    expect(css).not.toContain("[object Object]");
  });

  it.each([
    { width: 359, columns: 2 },
    { width: 599, columns: 2 },
    { width: 600, columns: 2 },
    { width: 1023, columns: 2 },
    { width: 1024, columns: 3 },
    { width: 1280, columns: 3 },
    { width: 1440, columns: 3 },
  ])("ширина $width px: $columns колонки", async ({ width, columns }) => {
    await renderGrid();

    expect(columnsAt(width)).toBe(columns);
  });

  /**
   * The point of the CSS grid: between the breakpoints nothing changes, so a smooth
   * resize cannot add or remove a row while the cards still fit.
   */
  it("на ширинах 359…1440 число колонок меняется только на bp-expanded (1024)", async () => {
    await renderGrid();
    const transitions: number[] = [];

    let previous = columnsAt(359);
    for (let width = 360; width <= 1440; width += 1) {
      const current = columnsAt(width);
      if (current !== previous) transitions.push(width);
      previous = current;
    }

    expect(transitions).toEqual([breakpoints.expanded]);
    expect(columnsAt(spacing["bp-expanded"] - 1)).toBe(GRID_COLUMNS.compact);
    expect(columnsAt(spacing["bp-expanded"])).toBe(GRID_COLUMNS.wide);
  });

  it("карточки не получают пиксельной ширины от сетки", async () => {
    await renderGrid();

    for (const card of cards()) {
      expect(paintedValue(card, "width", 1024)).not.toMatch(/px/);
    }
    // The grid itself only sizes its tracks, it never paints a width.
    expect(declarationsFor(grid(), "width")).toEqual([]);
  });

  it("alignStart выравнивает ряды по верху, без него — по умолчанию", async () => {
    await renderGrid({ alignStart: true });

    expect(
      declarationsFor(grid(), "align-items")
        .map((declaration) => declaration.value)
        .join(" "),
    ).toContain("start");

    await act(async () => host.unmount());
    host = createRoot(container);
    await renderGrid();

    expect(
      declarationsFor(grid(), "align-items")
        .map((declaration) => declaration.value)
        .join(" "),
    ).not.toContain("start");
  });
});
