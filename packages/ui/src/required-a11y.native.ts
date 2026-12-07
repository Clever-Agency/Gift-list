/**
 * The meaning of a required field for assistive tech — phone half (D-84).
 *
 * React Native 0.88 has no `aria-required` and no `required` in
 * `accessibilityState`, so VoiceOver and TalkBack learn about the rule from the
 * accessible name: the screen passes the word it uses for required fields
 * (`requiredLabel`, e.g. «обязательно») and it follows the label after a comma.
 * The visible `*` stays decorative. See `required-a11y.ts` for the browser.
 */
export type RequiredA11yProps = {
  /** The form cannot be sent while the field is empty. */
  required?: boolean;
};

export function requiredA11yProps(required: boolean | undefined) {
  // React Native has no `aria-required`: the word in the name is the meaning.
  void required;
  return {};
}

export function requiredA11yLabel(
  label: string,
  required: boolean | undefined,
  requiredLabel: string | undefined,
): string {
  return required && requiredLabel ? `${label}, ${requiredLabel}` : label;
}
