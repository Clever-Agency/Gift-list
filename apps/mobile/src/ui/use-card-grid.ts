import type { CardGridPlacement } from "@/ui/card-grid";

/**
 * `DESIGN.md` → Layout → columns (D-84 п. 18): the web grid is a real CSS grid
 * (`CardGridList`), so the number of columns is a media query and a card fills its
 * cell. The screen passes `width="100%"` and nothing measures the container: no
 * `ResizeObserver`, no pixel width with a fraction, and a resize cannot make the
 * last card jump to the next row.
 *
 * The phone keeps the numbers it always had: `card-grid.ts` counts the columns and
 * the card width from the window (`use-card-grid.native.ts`).
 */
export function useCardGrid(): CardGridPlacement {
  return { cardWidth: "100%" };
}
