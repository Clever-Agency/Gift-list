/**
 * Phone half of the `link-reset` platform pair. React Native draws no underline
 * on a `View`, and a phone `Button` is never an anchor (`href` is a web-only
 * target; navigation goes through the router), so there is nothing to reset. The
 * `inherit` colour of the web half is a CSS value a phone style does not accept,
 * so it must not reach React Native.
 */
export const linkReset = {} as const;
