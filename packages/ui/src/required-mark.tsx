import { Text } from "./text";

/**
 * The `*` after the label of a required field (D-84, `DESIGN.md` → Обязательное
 * поле).
 *
 * The star is `tone="destructive"`, i.e. the palette's `destructive-hover`:
 * `$destructive` on the paper is 4.31:1 in the light theme, below the 4.5:1 that
 * text needs, while `destructive-hover` keeps 5.45:1 there and passes in the dark
 * theme too (see `tokens-contrast.test.ts`). It is `aria-hidden`: the rule is
 * announced with `aria-required` on the control (the phone says the word passed
 * as `requiredLabel`), so the star must not land in the accessible name twice.
 */
export function RequiredMark() {
  return (
    <Text kind="label" tone="destructive" aria-hidden marginLeft={2}>
      *
    </Text>
  );
}

RequiredMark.displayName = "RequiredMark";
