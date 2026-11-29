import { styled } from "@tamagui/core";
import { Input as BehaviorInput } from "@tamagui/input";
import { XStack, YStack } from "@tamagui/stacks";
import { forwardRef, useId, type ComponentRef } from "react";
import { focusRing } from "./focus-ring";
import { fontFor } from "./font-style";
import { Pressable } from "./pressable";
import { RequiredMark } from "./required-mark";
import { requiredA11yProps } from "./required-a11y";
import { Text } from "./text";
import { spacing } from "./tokens";

const DateInput = styled(BehaviorInput, {
  name: "GLDateInput",
  ...fontFor("body"),
  fontSize: "$body",
  // One line box of the whole control: the date text and the browser's own
  // calendar button stay on the vertical centre (D-84, п. 23). The value needs
  // its unit: a bare number is a CSS multiplier, not a length.
  lineHeight: `${spacing["control-height"]}px`,
  color: "$foreground",
  backgroundColor: "$surface",
  borderWidth: 1,
  borderColor: "$border-strong focus:$ring",
  borderRadius: "$sm",
  height: "$control-height",
  paddingHorizontal: "$3",
  // No vertical padding: it would push the line box off the centre.
  paddingVertical: 0,
  // The same 2 px `$ring` with a 2 px offset as every other field and control
  // (`DESIGN.md` → «Кольцо фокуса»); the 1 px border still turns `$ring` too.
  ...focusRing,
  variants: {
    invalid: {
      true: { borderColor: "$destructive focus:$destructive" },
    },
  } as const,
});

export type DateFieldProps = {
  label: string;
  /** `YYYY-MM-DD`, or `""` when the owner has not chosen a day. */
  value: string;
  onChange: (value: string) => void;
  /** Inclusive lower bound, `YYYY-MM-DD`. The browser enforces it. */
  min?: string;
  /** Inclusive upper bound, `YYYY-MM-DD`. The browser enforces it. */
  max?: string;
  error?: string;
  hint?: string;
  /** Shown when a day is set, so the owner can clear an optional date. */
  clearLabel?: string;
  /**
   * `false` hides the clear button of a date that cannot be empty, e.g. a
   * reservation deadline. Defaults to `true`.
   */
  clearable?: boolean;
  /** Phone only: the button text. The browser input has its own empty state. */
  placeholder?: string;
  /** Phone only: the chosen day, already formatted for the button. */
  displayValue?: string;
  /** Phone only: closes the iOS sheet. */
  doneLabel?: string;
  /** The date cannot be empty (e.g. a reservation deadline): a `*` after the label and `aria-required` (D-84). */
  required?: boolean;
  /** Phone only: the word the `*` stands for, e.g. «обязательно». */
  requiredLabel?: string;
  testID?: string;
};

/**
 * `DESIGN.md` → Поле даты, the browser half: a real `<input type="date">`.
 * The phone twin is `date-field.native.tsx`. Copy arrives in props (AD-17).
 */
export const DateField = forwardRef<ComponentRef<typeof DateInput>, DateFieldProps>(
  function DateField(
    { label, value, onChange, min, max, error, hint, clearLabel, clearable, required, testID },
    ref,
  ) {
    const id = useId();
    const described = error || hint;
    const showClear = clearable !== false && clearLabel !== undefined && value !== "";

    function handleChange(next: string) {
      onChange(next);
    }

    function clear() {
      onChange("");
    }

    return (
      <YStack gap="$1" testID={testID}>
        <Text kind="label" render="label" htmlFor={id}>
          {label}
          {required ? <RequiredMark /> : null}
        </Text>
        <XStack
          testID={testID ? `${testID}-row` : undefined}
          alignItems="center"
          minHeight="$control-height"
          gap="$2"
        >
          <DateInput
            ref={ref}
            id={id}
            value={value}
            onChangeText={handleChange}
            invalid={Boolean(error)}
            aria-invalid={error ? true : undefined}
            {...requiredA11yProps(required)}
            aria-describedby={described ? `${id}-description` : undefined}
            flex={1}
            {...({ type: "date", min, max } as object)}
          />
          {showClear ? (
            <Pressable
              role="button"
              aria-label={clearLabel}
              onPress={clear}
              minHeight="$touch-target"
              minWidth="$touch-target"
              alignItems="center"
              justifyContent="center"
            >
              <Text kind="button">{clearLabel}</Text>
            </Pressable>
          ) : null}
        </XStack>
        {described ? (
          <Text
            id={`${id}-description`}
            kind="caption"
            tone={error ? "destructive" : "muted"}
            // The error is an alert (assertive by itself); only the hint is a
            // polite live region. Both at once contradict each other.
            role={error ? "alert" : undefined}
            aria-live={error ? undefined : "polite"}
          >
            {described}
          </Text>
        ) : null}
      </YStack>
    );
  },
);

DateField.displayName = "DateField";
