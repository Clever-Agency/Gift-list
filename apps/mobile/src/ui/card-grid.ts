import { GRID_COLUMNS, spacing } from "@gift-list/ui";

/** Safe-area insets that eat into the window width, e.g. a notch in landscape. */
export type GridInsets = { left?: number; right?: number };

/** The grid numbers of the phone: how many columns, and how wide each card. */
export type CardGrid = { columns: number; cardWidth: number };

/** The card width a screen hands to its cards: pixels on the phone, the cell on the web. */
export type CardWidth = number | "100%";

/**
 * What `useCardGrid` hands a screen. The phone still needs a pixel width, because its
 * cards wrap in a row; the web draws a CSS grid, where a card fills its cell, so the
 * width is `"100%"` and nothing is measured or recomputed on resize
 * (`DESIGN.md` → Layout → columns, D-84 п. 18).
 */
export type CardGridPlacement = { cardWidth: CardWidth };

/** `DESIGN.md` → Layout → columns: two columns up to `expanded`, three from it. */
export { GRID_COLUMNS };

/**
 * `DESIGN.md` → Layout → breakpoints: the page gutter is 16 on compact and 24 from
 * `bp-medium`. One source for both the column padding and the grid math, so the
 * cards can never be laid out for a wider area than they are drawn in.
 */
export function pageGutter(windowWidth: number): number {
  return windowWidth >= spacing["bp-medium"]
    ? spacing["page-gutter-lg"]
    : spacing["page-gutter"];
}

/**
 * The content width of an `expanded` window (1024 − 2 × 24): the third column appears
 * as soon as the content area is at least this wide. The `expanded` breakpoint is used
 * on purpose — the page gutter does not change there, so the phone's content-based
 * count and the web's window-based media clause agree on the same boundary.
 */
const WIDE_CONTENT = spacing["bp-expanded"] - spacing["page-gutter-lg"] * 2;

/**
 * `DESIGN.md` → Layout → columns: two columns on a phone or a tablet, three from the
 * `expanded` breakpoint (`GRID_COLUMNS`), with `grid-gap` between them. `card-min` no
 * longer decides the count — the v8 Pinterest card is narrow by design — but every row
 * is still exactly as wide as the content area it is drawn in.
 *
 * This is the phone's math: the web draws a CSS grid (`CardGridList`) and never asks
 * for a pixel width. `cardGrid` also stays the shared reference the web grid's
 * breakpoint rule is checked against.
 *
 * Review m7: the card width never goes negative. A very narrow area gets two cards as
 * wide as it allows instead of one `card-min` card that overflows.
 */
export function cardGridForContent(contentWidth: number): CardGrid {
  const content = Math.max(0, contentWidth);
  const gap = spacing["grid-gap"];
  const columns = content >= WIDE_CONTENT ? GRID_COLUMNS.wide : GRID_COLUMNS.compact;
  return {
    columns,
    cardWidth: Math.max(0, (content - gap * (columns - 1)) / columns),
  };
}

/**
 * `DESIGN.md` → Layout → columns: the content area is the window minus the
 * safe-area insets, the page gutter (16 compact, 24 from medium) and never wider
 * than `max-wide`; the column count comes from that width (2 up to `expanded`, 3 from
 * it). A sidebar or a right column would shrink the content area, and the count
 * follows.
 *
 * The grid math itself lives in `cardGridForContent`: this function only derives
 * the content width from the window. That is exactly right on the phone, where the
 * window is the content area; the web needs no width at all, because its grid is CSS.
 */
export function cardGrid(windowWidth: number, insets: GridInsets = {}): CardGrid {
  const available = Math.max(
    0,
    windowWidth - Math.max(0, insets.left ?? 0) - Math.max(0, insets.right ?? 0),
  );
  const gutter = pageGutter(windowWidth);
  const content = Math.max(0, Math.min(available, spacing["max-wide"]) - gutter * 2);
  return cardGridForContent(content);
}
