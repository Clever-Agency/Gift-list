// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cardGrid } from "@/ui/card-grid";
import { useCardGrid } from "./use-card-grid.native";

/**
 * D-84 п. 18 kept the phone's grid exactly as it was: the cards wrap in a row, so a
 * card still gets a pixel width — `cardGrid(windowWidth, insets).cardWidth`. The web
 * sibling hands `"100%"` for its CSS grid, so this test imports the `.native` file
 * directly (as `clipboard.native.test.ts` does) and compares it with the window-based
 * helper, safe-area insets included.
 */
const safeArea = vi.hoisted(() => ({ insets: { top: 0, right: 0, bottom: 0, left: 0 } }));

vi.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => safeArea.insets,
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let container: HTMLDivElement;

function GridProbe() {
  const { cardWidth } = useCardGrid();
  return <span data-testid="grid" data-card-width={String(cardWidth)} />;
}

GridProbe.displayName = "GridProbe";

function cardWidth(): number {
  const node = container.querySelector<HTMLElement>('[data-testid="grid"]');
  expect(node, "проба сетки").not.toBeNull();
  return Number((node as HTMLElement).dataset.cardWidth);
}

/** The window width `useWindowDimensions` delivers; `resize` re-renders the probe. */
async function mountAt(width: number) {
  Object.defineProperty(document.documentElement, "clientWidth", {
    configurable: true,
    value: width,
  });
  await act(async () => {
    window.dispatchEvent(new Event("resize"));
  });
  await act(async () => {
    root.render(<GridProbe />);
  });
}

beforeEach(() => {
  safeArea.insets = { top: 0, right: 0, bottom: 0, left: 0 };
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

describe("useCardGrid (native)", () => {
  it.each([360, 600, 1024, 1280])(
    "окно %ipx: та же ширина карточки, что cardGrid(width)",
    async (width) => {
      await mountAt(width);

      expect(cardWidth()).toBeCloseTo(cardGrid(width).cardWidth, 10);
      // The explicit numbers of the phone build: two columns up to the expanded
      // breakpoint, three from it.
      expect(cardGrid(width).columns).toBe(width < 1024 ? 2 : 3);
    },
  );

  it.each([640, 1150])(
    "окно %ipx с вырезами: та же ширина, что cardGrid(width, insets)",
    async (width) => {
      safeArea.insets = { top: 0, right: 44, bottom: 0, left: 44 };
      await mountAt(width);

      expect(cardWidth()).toBeCloseTo(cardGrid(width, { left: 44, right: 44 }).cardWidth, 10);
      // The insets really reach the numbers: a notch narrows the cards.
      expect(cardWidth()).not.toBeCloseTo(cardGrid(width).cardWidth, 10);
    },
  );
});
