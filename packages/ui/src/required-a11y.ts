/**
 * The meaning of a required field for assistive tech — browser half (D-84).
 *
 * The browser has `aria-required`, so the field is announced as required without
 * the visible `*` ever entering its accessible name (the mark is `aria-hidden`).
 * The phone has no `aria-required` in React Native 0.88: there the same meaning
 * rides in the accessible label as a word («обязательно»), which the screen
 * passes as `requiredLabel` — see `required-a11y.native.ts`.
 */
export type RequiredA11yProps = {
  /** The form cannot be sent while the field is empty. */
  required?: boolean;
};

export function requiredA11yProps(required: boolean | undefined) {
  return required ? { "aria-required": true } : {};
}

/**
 * The accessible name of the control. The browser already knows the field is
 * required from `aria-required`, so the visible label stays as written.
 */
export function requiredA11yLabel(
  label: string,
  required: boolean | undefined,
  requiredLabel: string | undefined,
): string {
  // The browser has `aria-required`; the accessible name stays as written.
  void required;
  void requiredLabel;
  return label;
}
