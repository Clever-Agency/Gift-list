// @vitest-environment happy-dom
import { breakpoints, spacing } from "@gift-list/ui";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { declarationsFor, findByPaint, paintedSpace, paintedValue } from "@/test/tamagui-css";
import { pageGutter } from "@/ui/card-grid";
import { SessionLoadingScreen } from "@/ui/session-loading-screen";

/**
 * D-84 п. 18: the gutter is the Tamagui media clause `$page-gutter
 * medium:$page-gutter-lg`, so the browser turns it into a CSS media query and the
 * phone uses the same key.
 *
 * A form skeleton no longer takes a number: it is `width="100%"` of the column
 * content box, and that box still adds up to the old
 * `min(window, max-form) − 2·gutter`. The wide skeleton stands in the same CSS grid
 * as the cards (`LoadingCards`): two columns up to `bp-expanded`, three from it, no
 * pixel width from JS.
 *
 * Widths come from the CSS Tamagui actually generated (see `@/test/tamagui-css`),
 * not from a browser layout: real rendering on a phone and in a browser is a
 * manual check.
 */

/** The window width the screen sees; `calls` proves the probe hits this mock. */
const viewport = vi.hoisted(() => ({ width: 1024, calls: 0 }));

vi.mock("react-native", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-native")>();
  function useWindowDimensions() {
    viewport.calls += 1;
    return { ...actual.useWindowDimensions(), width: viewport.width };
  }
  return { ...actual, useWindowDimensions };
});

vi.mock("use-intl", async () => {
  const { readFileSync } = await import("node:fs");
  const { dirname, join } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const root = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
  const common = JSON.parse(
    readFileSync(join(root, "packages/contracts/src/i18n/ru/common.json"), "utf8"),
  ) as Record<string, unknown>;

  function lookup(catalog: unknown, key: string): string {
    let node = catalog;
    for (const part of key.split(".")) {
      if (typeof node !== "object" || node == null || !(part in node)) return key;
      node = (node as Record<string, unknown>)[part];
    }
    return typeof node === "string" ? node : key;
  }

  return {
    useTranslations: (namespace: string) => (key: string) =>
      lookup(namespace === "common" ? common : {}, key),
  };
});

vi.mock("react-native-safe-area-context", async () => {
  const React = await import("react");
  return {
    SafeAreaView: ({ children }: { children?: React.ReactNode }) =>
      React.createElement("div", null, children),
    // The browser mock has no notch: the grid reads the window width only.
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let container: HTMLElement;

async function mount(element: ReactNode) {
  await act(async () => {
    root.render(element);
  });
}

beforeEach(() => {
  viewport.width = 1024;
  viewport.calls = 0;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

describe("SessionLoadingScreen", () => {
  it("широкий экран: одна прокрутка страницы, живая область и три скелетона", async () => {
    await mount(<SessionLoadingScreen />);

    const page = container.querySelector<HTMLElement>('[data-testid="session-loading-page"]');
    expect(page).not.toBeNull();
    expect(getComputedStyle(page as Element).overflowY).toBe("auto");
    // D-84 п. 18: a stable gutter keeps the column from narrowing when the scrollbar
    // appears, so the grid never re-flows because of it.
    expect(page?.getAttribute("style") ?? "").toContain("scrollbar-gutter: stable");

    const region = container.querySelector<HTMLElement>('[data-testid="session-loading"]');
    expect(region).not.toBeNull();
    expect(region?.getAttribute("role")).toBe("status");
    expect(region?.getAttribute("aria-busy")).toBe("true");
    expect(region?.getAttribute("aria-label")).toBe("Загружаем");
    expect(container.querySelectorAll('[data-testid="wish-card-skeleton"]')).toHaveLength(3);

    const footer = container.querySelector<HTMLElement>('[data-testid="page-footer"]');
    expect(footer).not.toBeNull();
    expect(footer?.getAttribute("role")).toBe("contentinfo");
    expect(footer?.textContent).toContain("Сделано с любовью командой cleverAgency");

    const scrollers = Array.from(container.querySelectorAll("*")).filter((node) =>
      ["auto", "scroll"].includes(getComputedStyle(node).overflowY),
    );
    expect(scrollers).toEqual([page]);
  });

  it("форма: одна карточка-скелетон и тот же стабильный testID", async () => {
    await mount(<SessionLoadingScreen size="form" />);

    expect(container.querySelector('[data-testid="session-loading"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-testid="wish-card-skeleton"]')).toHaveLength(1);
  });
});

/** The one `GLColumn` of the page: the column whose padding is the page gutter. */
function column(): HTMLElement {
  const node = container.querySelector<HTMLElement>('[name="GLColumn"]');
  expect(node, "колонка страницы").not.toBeNull();
  return node as HTMLElement;
}

/** The first skeleton card; the grid paints it with the width the screen passed. */
function card(): HTMLElement {
  const node = container.querySelector<HTMLElement>('[data-testid="wish-card-skeleton"]');
  expect(node, "карточка-скелетон").not.toBeNull();
  return node as HTMLElement;
}

/** Mounts the screen at one column size and one window width. */
async function mountAt(width: number, size?: "form" | "wide") {
  viewport.width = width;
  await mount(<SessionLoadingScreen size={size} />);
}

/** Replaces the mounted screen with a fresh one at another width/size. */
async function remountAt(width: number, size?: "form" | "wide") {
  await act(async () => root.unmount());
  root = createRoot(container);
  await mountAt(width, size);
}

/**
 * The old JS formula for a form skeleton, kept as the reference the CSS column has
 * to reproduce: `min(window, max-form) − 2·gutter`.
 */
function oldFormCardWidth(width: number): number {
  return Math.max(0, Math.min(width, spacing["max-form"]) - pageGutter(width) * 2);
}

/** The number of tracks of a `grid-template-columns` value (`repeat(N, …)`). */
function columnsOf(element: Element, width: number): number | undefined {
  const value = paintedValue(element, "grid-template-columns", width);
  const found = value?.match(/repeat\(\s*(\d+)\s*,/);
  return found == null ? undefined : Number(found[1]);
}

/** The live region of the skeleton: on the web it is the CSS grid of the cards. */
function loadingRegion(): HTMLElement {
  const node = container.querySelector<HTMLElement>('[data-testid="session-loading"]');
  expect(node, "область скелетона").not.toBeNull();
  return node as HTMLElement;
}

/**
 * The column `max-width` is a size token (`var(--t-size-max-form)`), which the
 * shared `paintedSpace` does not resolve; the value lives in `spacing` all the same.
 */
function paintedMaxWidth(width: number): number | undefined {
  const token = paintedValue(column(), "max-width", width)?.match(/var\(--t-size-([\w-]+)\)/)?.[1];
  return token === undefined ? undefined : spacing[token as keyof typeof spacing];
}

describe("W12.15: SessionLoadingScreen на медиа-пропсах", () => {
  it("мок ширины окна живой: проба через тот же импорт видит заданное значение", async () => {
    // The form no longer reads the width, but the hook stays unconditional, so a
    // zero call count would prove nothing; the probe shows the value is delivered.
    const { useWindowDimensions } = await import("react-native");
    function Probe() {
      return <span>{String(useWindowDimensions().width)}</span>;
    }
    viewport.width = 777;
    await act(async () => root.render(<Probe />));

    expect(container.textContent).toBe("777");
    expect(viewport.calls).toBeGreaterThan(0);
  });

  describe.each(["form", "wide"] as const)("size=%s", (size) => {
    it.each([360, 600, 1024, 1280])("ширина %ipx: отступ как у pageGutter", async (width) => {
      await mountAt(width, size);

      expect(paintedSpace(column(), "padding-inline", width)).toBe(pageGutter(width));
    });

    it("граница одна и та же: 16 до bp-medium, 24 от bp-medium", async () => {
      await mountAt(360, size);
      const element = column();

      expect(paintedSpace(element, "padding-inline", 360)).toBe(spacing["page-gutter"]);
      expect(paintedSpace(element, "padding-inline", breakpoints.medium - 1)).toBe(
        spacing["page-gutter"],
      );
      expect(paintedSpace(element, "padding-inline", breakpoints.medium)).toBe(
        spacing["page-gutter-lg"],
      );
      expect(paintedSpace(element, "padding-inline", 1280)).toBe(spacing["page-gutter-lg"]);
    });

    it("меняется только на одной медиа-точке, без лишних правил", async () => {
      await mountAt(360, size);
      const gutterRules = declarationsFor(column(), "padding-inline");

      expect(gutterRules).toHaveLength(2);
      const conditions = gutterRules.map((rule) => rule.minWidth);
      expect(conditions).toContain(null);
      expect(conditions).toContain(breakpoints.medium);
    });
  });

  it.each([360, 600, 1024, 1280])(
    "форма на %ipx: карточка на всю колонку, а колонка даёт прежнюю формулу",
    async (width) => {
      await mountAt(width, "form");

      // The card has no pixel width any more: it fills the column content box.
      expect(paintedValue(card(), "width", width)).toBe("100%");
      expect(paintedMaxWidth(width)).toBe(spacing["max-form"]);

      // That box is the old formula: `max-form` capped to the window, minus the gutter.
      const content = Math.min(width, paintedMaxWidth(width) ?? width) -
        (paintedSpace(column(), "padding-inline", width) ?? 0) * 2;
      expect(content).toBe(oldFormCardWidth(width));
    },
  );

  it.each([360, 600, 1024, 1280])(
    "wide на %ipx: скелетоны в CSS-сетке карточек, карточка на всю ячейку",
    async (width) => {
      await mountAt(width, "wide");

      expect(paintedValue(loadingRegion(), "display", width)).toBe("grid");
      expect(columnsOf(loadingRegion(), width)).toBe(
        width >= breakpoints.expanded ? 3 : 2,
      );
      expect(paintedValue(card(), "width", width)).toBe("100%");
    },
  );

  it("форма не зависит от ширины окна: та же карточка при 360 и 1280", async () => {
    await mountAt(360, "form");
    const narrowCard = card().className;
    const narrowRules = declarationsFor(column(), "padding-inline").map(
      (rule) => `${rule.minWidth}:${rule.value}`,
    );

    await remountAt(1280, "form");

    expect(card().className).toBe(narrowCard);
    expect(
      declarationsFor(column(), "padding-inline").map((rule) => `${rule.minWidth}:${rule.value}`),
    ).toEqual(narrowRules);
  });

  it("контроль: у wide число колонок меняется на bp-expanded", async () => {
    await mountAt(breakpoints.expanded - 1, "wide");
    expect(columnsOf(loadingRegion(), breakpoints.expanded - 1)).toBe(2);

    await remountAt(breakpoints.expanded, "wide");
    expect(columnsOf(loadingRegion(), breakpoints.expanded)).toBe(3);
  });

  it("форма: один скелетон на всю колонку, а не первая ячейка сетки", async () => {
    await mountAt(1280, "form");

    expect(paintedValue(loadingRegion(), "grid-template-columns", 1280)).toBe(
      "minmax(0, 1fr)",
    );
    expect(paintedValue(card(), "width", 1280)).toBe("100%");
  });

  it("число карточек скелета: одна для формы, три для wide", async () => {
    await mountAt(1024, "form");
    expect(container.querySelectorAll('[data-testid="wish-card-skeleton"]')).toHaveLength(1);

    await remountAt(1024, "wide");
    expect(container.querySelectorAll('[data-testid="wish-card-skeleton"]')).toHaveLength(3);
  });

  it("padding и gap — токены $2/$section-gap/$grid-gap с прежними px", async () => {
    await mountAt(1024);
    const body = findByPaint(container, "padding-top", "2");
    const region = body as Element;

    expect(body, "контент скелетона").toBeDefined();
    expect(paintedValue(region, "padding-top", 1024)).toBe("var(--t-space-2)");
    expect(paintedSpace(region, "padding-top", 1024)).toBe(spacing["grid-gap"] / 2);
    expect(paintedValue(region, "padding-bottom", 1024)).toBe("var(--t-space-section-gap)");
    expect(paintedSpace(region, "padding-bottom", 1024)).toBe(spacing["section-gap"]);
    expect(paintedSpace(region, "gap", 1024)).toBe(spacing["grid-gap"]);
  });

  it("на ширинах 359…1440 число колонок меняется только на bp-expanded", async () => {
    await mountAt(360, "wide");
    const rules = declarationsFor(loadingRegion(), "grid-template-columns");
    const transitions: number[] = [];

    function columnsAtWidth(width: number): number {
      let columns = 0;
      for (const rule of rules) {
        if (rule.minWidth !== null && width < rule.minWidth) continue;
        columns = Number(/repeat\(\s*(\d+)\s*,/.exec(rule.value)?.[1] ?? 0);
      }
      return columns;
    }

    let previous = columnsAtWidth(359);
    for (let width = 360; width <= 1440; width += 1) {
      const current = columnsAtWidth(width);
      if (current !== previous) transitions.push(width);
      previous = current;
    }

    expect(transitions).toEqual([breakpoints.expanded]);
  });

  it("на границе bp-medium отступ и сетка согласованы: карточка с отступами не шире колонки", async () => {
    for (const width of [breakpoints.medium - 1, breakpoints.medium]) {
      await remountAt(width, "wide");
      const cssGutter = paintedSpace(column(), "padding-inline", width) ?? 0;

      expect(cssGutter).toBe(pageGutter(width));
      // The skeleton fills its cell; the cell is never wider than the column.
      expect(paintedValue(card(), "width", width)).toBe("100%");
      expect(cssGutter * 2).toBeLessThanOrEqual(Math.min(width, spacing["max-wide"]));
    }
  });
});
