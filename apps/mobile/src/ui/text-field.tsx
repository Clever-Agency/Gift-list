import {
  PasswordField as UiPasswordField,
  TextField as UiTextField,
  type PasswordFieldProps,
  type TextFieldProps,
} from "@gift-list/ui";
import type { Ref } from "react";
import type { TextInputInstance } from "react-native";
import { useTranslations } from "use-intl";

type FieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  error?: string;
  hint?: string;
  /** The form cannot be sent while the field is empty (D-84): a `*` and a word for the speaker. */
  required?: boolean;
  /** Everything else of the input: `keyboardType`, `autoComplete`, `onSubmitEditing`… */
  input?: TextFieldProps["input"] & {
    /** React Native's name for a read-only field; the package spells it `readOnly`. */
    editable?: boolean;
  };
  /** Multi-line (`<textarea>` on the web), `rows` lines tall. */
  multiline?: boolean;
  rows?: number;
  /** Lets the screen move focus back to the field, e.g. after a server-side error. */
  inputRef?: Ref<TextInputInstance>;
};

/**
 * Labelled text field of the app. The look and the accessibility wiring (label,
 * `aria-describedby`, `aria-invalid`, alert for the error) live in `@gift-list/ui`;
 * this wrapper keeps the `inputRef` name the screens already use and adds the
 * phone word of a required field (`form.required`), so a screen passes only
 * `required`.
 */
export function TextField({ inputRef, input, required, ...props }: FieldProps) {
  const t = useTranslations("app");
  return (
    <UiTextField
      {...props}
      required={required}
      requiredLabel={required ? t("form.required") : undefined}
      input={withReadOnly(input)}
      ref={inputRef as never}
    />
  );
}

TextField.displayName = "TextField";

function withReadOnly(input: FieldProps["input"]): TextFieldProps["input"] {
  if (!input) return input;
  const { editable, ...rest } = input;
  return editable === false ? { ...rest, readOnly: true } : rest;
}

/** The password field with its icon-only reveal toggle (`showLabel` is the catalogue text). */
export function PasswordField({
  input,
  inputRef,
  required,
  ...props
}: Omit<PasswordFieldProps, "input" | "requiredLabel"> & {
  required?: boolean;
  input?: FieldProps["input"];
  /** Lets the screen move focus back to the field, e.g. after a validation error. */
  inputRef?: Ref<TextInputInstance>;
}) {
  const t = useTranslations("app");
  return (
    <UiPasswordField
      {...props}
      required={required}
      requiredLabel={required ? t("form.required") : undefined}
      input={withReadOnly(input)}
      ref={inputRef as never}
    />
  );
}

PasswordField.displayName = "PasswordField";
