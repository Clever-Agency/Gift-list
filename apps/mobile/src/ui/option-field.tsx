import {
  Button,
  Choice,
  ChoiceList,
  Close,
  Dialog,
  RequiredMark,
  SearchField,
  spacing,
  Text,
  useThemeColor,
  YStack,
} from "@gift-list/ui";
import { useId, useState } from "react";
import { Platform } from "react-native";
import { useLocale, useTranslations } from "use-intl";

export type PickerOption = { value: string; label: string };

type OptionFieldProps = {
  /** Visible label and the dialog title. */
  label: string;
  /** The accessible name, when the visible label alone is ambiguous. */
  accessibleLabel?: string;
  value: string | null;
  /**
   * The option that clears the field and the text of the empty button. Without
   * it the field always has a value (the time zone) and no «not set» row is shown.
   */
  emptyLabel?: string;
  options: readonly PickerOption[];
  onChange: (value: string | null) => void;
  error?: string;
  /** A permanent line under the field in `muted-foreground`, e.g. who sees the value. */
  hint?: string;
  /** A value is mandatory (D-84): a `*` after the label and the word for the speaker. */
  required?: boolean;
  search?: { label: string; placeholder: string; clearLabel: string; empty: string };
  testID?: string;
};

/**
 * A simple accessible select (CLE-129/T8.3, Story 7.2): a labelled button shows
 * the chosen value, and the shared `Dialog` with a `radiogroup` of `Choice` rows
 * makes the choice. There is no separate `Select` in `@gift-list/ui`, and no new
 * dependency is allowed; hover and focus come from `Button`, `Choice` and
 * `SearchField` of the package. «Профиль» uses it for the country, «Настройки» —
 * for the IANA time zone, «Личные данные» — for the optional birth year, whose
 * hint sits under the field (`BirthdayPicker` keeps its hint the same way).
 */
export function OptionField({
  label,
  accessibleLabel,
  value,
  emptyLabel,
  options,
  onChange,
  error,
  hint,
  required,
  search,
  testID,
}: OptionFieldProps) {
  const t = useTranslations("app");
  const locale = useLocale();
  const iconColor = useThemeColor("foreground");
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selected = options.find((option) => option.value === value);
  const current = selected?.label ?? emptyLabel ?? "";
  const described = error ?? hint;
  const descriptionId = described === undefined ? undefined : `${id}-description`;
  const requiredLabel = required ? t("form.required") : undefined;
  // The browser reads `aria-required` on the radiogroup; a phone has no such state,
  // so the word follows the name of the trigger button there (D-84).
  const triggerLabel = `${accessibleLabel ?? label}: ${current}`;
  const triggerAriaLabel =
    Platform.OS === "web" || !requiredLabel ? triggerLabel : `${triggerLabel}, ${requiredLabel}`;
  const needle = query.trim().toLocaleLowerCase(locale);
  const shown =
    needle === ""
      ? options
      : options.filter((option) => option.label.toLocaleLowerCase(locale).includes(needle));

  function openLayer() {
    setQuery("");
    setOpen(true);
  }

  function closeLayer() {
    setOpen(false);
  }

  function selectOption(next: string | null) {
    setOpen(false);
    onChange(next);
  }

  function chooseEmpty() {
    selectOption(null);
  }

  return (
    <YStack gap="$1" flex={1} minWidth={0} testID={testID}>
      <Text kind="label">
        {label}
        {required ? <RequiredMark /> : null}
      </Text>
      <Button
        variant="outline"
        label={current}
        ariaLabel={triggerAriaLabel}
        ariaDescribedBy={descriptionId}
        hint={described}
        onPress={openLayer}
      />
      {described === undefined ? null : (
        <Text
          id={descriptionId}
          kind="caption"
          tone={error ? "destructive" : "muted"}
          role={error ? "alert" : undefined}
          aria-live={error ? undefined : "polite"}
        >
          {described}
        </Text>
      )}
      <Dialog
        open={open}
        title={label}
        onClose={closeLayer}
        layout="detail"
        testID={testID ? `${testID}-layer` : undefined}
        closeAction={{
          label: t("toast.close"),
          icon: <Close size={spacing["icon-nav"]} color={iconColor} />,
        }}
      >
        <YStack gap="$grid-gap">
          {search ? (
            <SearchField
              label={search.label}
              placeholder={search.placeholder}
              value={query}
              onChangeText={setQuery}
              clearLabel={search.clearLabel}
            />
          ) : null}
          {search && needle !== "" && shown.length === 0 ? (
            <Text kind="caption" tone="muted">
              {search.empty}
            </Text>
          ) : null}
          <ChoiceList label={label} variant="row" required={required} requiredLabel={requiredLabel}>
            {emptyLabel === undefined ? null : (
              <Choice
                variant="row"
                label={emptyLabel}
                selected={value === null}
                onPress={chooseEmpty}
              />
            )}
            {shown.map(function renderOption(option) {
              function chooseOption() {
                selectOption(option.value);
              }

              return (
                <Choice
                  key={option.value}
                  variant="row"
                  label={option.label}
                  selected={option.value === value}
                  onPress={chooseOption}
                />
              );
            })}
          </ChoiceList>
        </YStack>
      </Dialog>
    </YStack>
  );
}

OptionField.displayName = "OptionField";
