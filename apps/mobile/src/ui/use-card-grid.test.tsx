// @vitest-environment happy-dom
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCardGrid } from "@/ui/use-card-grid";

/**
 * D-84 п. 18: the web card grid is a CSS grid (`CardGridList`). The screen only has to
 * hand its cards `width="100%"`; there is no measurement of the container and no pixel
 * width, so a resize can never make the last card of a row jump.
 *
 * The phone keeps its numbers: `use-card-grid.native.ts` returns `cardGrid(windowWidth,
 * insets).cardWidth` and has its own suite.
 */
vi.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let container: HTMLDivElement;
/** Commits of the probe: a change of the window width must not re-render the grid. */
let commits = 0;

function GridProbe() {
  const { cardWidth } = useCardGrid();
  useEffect(function countCommit() {
    commits += 1;
  });
  return <span data-testid="grid" data-card-width={String(cardWidth)} />;
}

GridProbe.displayName = "GridProbe";

function paintedWidth(): string | null | undefined {
  return container.querySelector<HTMLElement>('[data-testid="grid"]')?.dataset.cardWidth;
}

/**
 * The window width `useWindowDimensions` reads on web: happy-dom keeps
 * `documentElement.clientWidth` at 0 unless a test sets it, and `resize` is what
 * makes react-native-web hand the new value to a mounted hook.
 */
async function setWindowWidth(width: number) {
  Object.defineProperty(document.documentElement, "clientWidth", {
    configurable: true,
    value: width,
  });
  await act(async () => {
    window.dispatchEvent(new Event("resize"));
  });
}

async function mountAt(width: number) {
  await setWindowWidth(width);
  await act(async () => {
    root.render(<GridProbe />);
  });
}

beforeEach(() => {
  commits = 0;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  Reflect.deleteProperty(document.documentElement, "clientWidth");
  await act(async () => {
    window.dispatchEvent(new Event("resize"));
  });
});

describe("useCardGrid (web)", () => {
  it.each([360, 600, 1024, 1280, 1440])(
    "окно %ipx: карточка занимает ячейку, а не пиксели",
    async (width) => {
      await mountAt(width);

      expect(paintedWidth()).toBe("100%");
    },
  );

  it("смена ширины окна не перерисовывает сетку: ширину решает CSS", async () => {
    await mountAt(600);
    const settled = commits;

    await setWindowWidth(1280);

    expect(commits).toBe(settled);
    expect(paintedWidth()).toBe("100%");
  });

  it("не читает ResizeObserver: замер контейнера больше не нужен", async () => {
    const observer = vi.fn();
    Object.defineProperty(globalThis, "ResizeObserver", {
      configurable: true,
      writable: true,
      value: observer,
    });

    await mountAt(600);

    expect(observer).not.toHaveBeenCalled();
    Reflect.deleteProperty(globalThis, "ResizeObserver");
  });
});
