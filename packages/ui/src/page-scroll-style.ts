/**
 * `DESIGN.md` → Layout → columns (D-84 п. 18): a classic scrollbar takes its width from
 * the column, and the card grid would re-lay out the moment the list grows tall enough
 * to scroll. A stable gutter reserves that place up front, so the content width — and
 * the columns built on it — never change when the scrollbar appears.
 *
 * Web half of the platform pair: the phone (`page-scroll-style.native.ts`) has no
 * scrollbar that eats width, so it passes no style at all.
 */
export const pageScrollStyle = {
  scrollbarGutter: "stable",
} as const;
