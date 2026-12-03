/**
 * The reset of a link-button on the web (`docs/ui-rules.md` → Ссылки и кнопки,
 * п. 25; `DESIGN.md` → Next-страницы). Web half of the platform pair; the phone
 * takes `link-reset.native.ts`.
 *
 * The browser paints an `<a>` itself: the underline and the `:link` / `:visited` /
 * `:active` colours of the user agent. On a `Button` with `href` that paint draws
 * the link frame red on press while the label keeps its token colour, so a button
 * looks like a raw link for a moment. `textDecorationLine: "none"` removes the
 * underline in every state, and `color: "inherit"` takes the UA link colour away
 * from the anchor itself. The label and the icon still take their colour from the
 * variant tokens — they are the elements that paint the text and the glyph.
 *
 * The same pair of declarations is on `NavItem` and `PersonRow`: every web anchor
 * inside a `packages/ui` component keeps the design-system look, not the browser's.
 */
export const linkReset = {
  textDecorationLine: "none",
  color: "inherit",
} as const;
