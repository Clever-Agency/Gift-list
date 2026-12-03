/**
 * `DESIGN.md` → Layout → columns: the card grid of the app has two columns up to the
 * `expanded` breakpoint and three from it. The same numbers are used by the web CSS
 * grid (`CardGridList`, `LoadingCards`) and by the phone's grid maths
 * (`apps/mobile/src/ui/card-grid.ts`), so the platforms cannot drift apart.
 */
export const GRID_COLUMNS = { compact: 2, wide: 3 } as const;

/**
 * `DESIGN.md` → Layout → columns: one `grid-template-columns` value of the web card
 * grid. `minmax(0, 1fr)` lets a cell shrink below its content, so a long word can
 * never widen a column; no pixel width is computed in JS (D-84 п. 18).
 */
export function gridTemplateColumns(columns: number): string {
  return `repeat(${columns}, minmax(0, 1fr))`;
}

/**
 * The media clauses of the web card grid: the base rule the browser and the server
 * share, and the `expanded` rule that adds the third column. This object is the
 * Tamagui *media-value* syntax — `{ default, [mediaKey] }`, not the `{ enter, exit }`
 * animation states — so each key becomes a real `@media (min-width: …)` query and a
 * resize never recomputes a width (D-84 п. 18). `card-grid-list.test.tsx` and
 * `LoadingCards`' test read the generated CSS: `repeat(2, minmax(0, 1fr))` at the
 * base and `repeat(3, minmax(0, 1fr))` inside `@media (min-width: 1024px)`, and never
 * the string `[object Object]`.
 */
export const CARD_GRID_TEMPLATE = {
  default: gridTemplateColumns(GRID_COLUMNS.compact),
  expanded: gridTemplateColumns(GRID_COLUMNS.wide),
} as const;
