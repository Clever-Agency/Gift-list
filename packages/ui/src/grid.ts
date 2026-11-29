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
 * share, and the `expanded` rule that adds the third column. A Tamagui media key turns
 * into a real `@media (min-width: …)` query, so a resize never recomputes a width.
 */
export const CARD_GRID_TEMPLATE = {
  default: gridTemplateColumns(GRID_COLUMNS.compact),
  expanded: gridTemplateColumns(GRID_COLUMNS.wide),
} as const;
