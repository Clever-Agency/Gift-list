/**
 * The inset a clipping container keeps around the controls inside it
 * (`DESIGN.md` → Доступность → «Видимый фокус», `docs/ui-rules.md` §1, D-84).
 *
 * The ring of `focus-ring.ts` is 2 px wide at a 2 px offset, so it reaches 4 px
 * outside a field or a button. A parent with `overflow: hidden/auto` paints only
 * what lies inside its padding box: without this inset the outer half of the ring
 * is cut off. The number lives here, not in a native pair, because the scroll area
 * of a layer reads it on the web and the phone needs the same value for its own
 * layouts.
 */
export const ringInset = 4;

/**
 * The inset as a style pair: the padding keeps the ring whole, the negative
 * margin puts the content back where it was, so the screen does not shift by the
 * inset. Web-only in the layer scroll: a phone paints no outline and React Native
 * warns about a `padding` on a `ScrollView`.
 */
export const ringInsetStyle = { padding: ringInset, margin: -ringInset } as const;
