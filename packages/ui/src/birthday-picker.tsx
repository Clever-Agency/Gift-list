import { XStack, YStack } from "@tamagui/stacks";
import { useId, useState } from "react";
import { Button } from "./button";
import { Choice, ChoiceList } from "./choice";
import { Dialog } from "./dialog";
import { Close } from "./icons";
import { Text } from "./text";
import { useThemeColor } from "./theme-color";
import { spacing } from "./tokens";

/** A birthday is a day and a month: the year is a separate optional field (D-73). */
export type BirthdayValue = {
  /** 1–31; February keeps 29, because the year is unknown. */
  day: number;
  /** 1–12. */
  month: number;
};

/**
 * The last day every month offers when no year is chosen (`AD-29`): February stops
 * at 29, so a birthday on 29 February stays a real answer (D-73).
 */
const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

/** Days of a month of a birthday; an unknown month has none. */
export function birthdayDaysInMonth(month: number): number {
  return MONTH_DAYS[month - 1] ?? 0;
}

/** Whether the pair is a real birthday: 1–12 and 1…days of that month. */
export function isBirthdayValue(value: BirthdayValue | null): value is BirthdayValue {
  if (value === null) return false;
  if (!Number.isInteger(value.month) || !Number.isInteger(value.day)) return false;
  return value.month >= 1 && value.month <= 12 && value.day >= 1 && value.day <= birthdayDaysInMonth(value.month);
}

type Draft = {
  month: number | null;
  day: number | null;
};

const EMPTY_DRAFT: Draft = { month: null, day: null };

export type BirthdayPickerProps = {
  /** The visible label of the field and the default heading of the layer. */
  label: string;
  /** The saved day and month, or `null` when the owner has not chosen one. */
  value: BirthdayValue | null;
  /** The confirmed pair, or `null` from «Очистить»; the caller owns the value. */
  onChange: (value: BirthdayValue | null) => void;
  /**
   * Twelve month names in calendar order (the nominative the buttons show, e.g.
   * «Январь»). Copy comes from the caller: `packages/ui` has no translations.
   */
  months: readonly string[];
  /** The text of the empty field, e.g. «Выбрать». */
  emptyLabel: string;
  /** The accessible name of the trigger when the visible label alone is ambiguous. */
  accessibleLabel?: string;
  /** The heading of the layer; defaults to `label`. */
  title?: string;
  /** The accessible name of the month group, e.g. «Месяц». */
  monthLabel: string;
  /** The accessible name of the day group, e.g. «День». */
  dayLabel: string;
  /** Shown before a month is chosen: the days appear only with a month. */
  monthFirstLabel: string;
  /** The confirm action of the layer, e.g. «Готово». Disabled until day and month are chosen. */
  doneLabel: string;
  /** The clear action of the layer, e.g. «Очистить». Shown only while a value is saved. */
  clearLabel?: string;
  /** The accessible name of the close cross, e.g. «Закрыть». */
  closeLabel?: string;
  /** The saved pair as a phrase, e.g. «29 февраля»; defaults to «day month». */
  formatValue?: (value: BirthdayValue) => string;
  /** A permanent line under the field in `muted-foreground`, e.g. who sees the birthday. */
  hint?: string;
  /** A validation error from the screen; replaces the hint. */
  error?: string;
  testID?: string;
};

/**
 * `DESIGN.md` → BirthdayPicker (D-73): the «День рождения» field of
 * `/settings/personal`. The button shows the saved day and month; pressing it opens
 * a `Dialog` with the months as chips and, once a month is chosen, the days as
 * chips. There is no year: the system date picker always asks for one, so this is
 * the deliberate exception to «use the system picker» (`DESIGN.md` → BirthdayPicker, D-73). 29
 * February is offered in February. «Готово» saves the pair, «Очистить» removes it,
 * the cross and Esc leave the saved value untouched. Copy arrives in props (AD-17).
 */
export function BirthdayPicker({
  label,
  value,
  onChange,
  months,
  emptyLabel,
  accessibleLabel,
  title,
  monthLabel,
  dayLabel,
  monthFirstLabel,
  doneLabel,
  clearLabel,
  closeLabel,
  formatValue,
  hint,
  error,
  testID,
}: BirthdayPickerProps) {
  const id = useId();
  const iconColor = useThemeColor("foreground");
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);

  const saved = isBirthdayValue(value) ? value : null;
  const current = saved === null ? emptyLabel : formatBirthday(saved, months, formatValue);
  const described = error ?? hint;
  const descriptionId = described ? `${id}-description` : undefined;
  const days = draft.month === null ? [] : Array.from({ length: birthdayDaysInMonth(draft.month) }, function makeDay(_, index) {
    return index + 1;
  });
  const complete = draft.month !== null && draft.day !== null;

  function openLayer() {
    setDraft(saved === null ? EMPTY_DRAFT : { day: saved.day, month: saved.month });
    setOpen(true);
  }

  function closeLayer() {
    setOpen(false);
  }

  function chooseMonth(month: number) {
    setDraft(function withMonth(currentDraft) {
      const day = currentDraft.day;
      return { month, day: day !== null && day > birthdayDaysInMonth(month) ? null : day };
    });
  }

  function chooseDay(day: number) {
    setDraft(function withDay(currentDraft) {
      return { ...currentDraft, day };
    });
  }

  function confirm() {
    if (draft.month === null || draft.day === null) return;
    setOpen(false);
    onChange({ day: draft.day, month: draft.month });
  }

  function clear() {
    setOpen(false);
    onChange(null);
  }

  return (
    <YStack gap="$1" testID={testID}>
      <Text kind="label">{label}</Text>
      <Button
        variant="outline"
        fullWidth
        label={current}
        ariaLabel={`${accessibleLabel ?? label}: ${current}`}
        ariaDescribedBy={descriptionId}
        hint={described}
        onPress={openLayer}
        testID={testID ? `${testID}-trigger` : undefined}
      />
      {described ? (
        <Text
          id={descriptionId}
          kind="caption"
          tone={error ? "destructive" : "muted"}
          role={error ? "alert" : undefined}
          aria-live={error ? undefined : "polite"}
        >
          {described}
        </Text>
      ) : null}
      <Dialog
        open={open}
        title={title ?? label}
        onClose={closeLayer}
        layout="detail"
        testID={testID ? `${testID}-layer` : undefined}
        closeAction={
          closeLabel === undefined
            ? undefined
            : { label: closeLabel, icon: <Close size={spacing["icon-nav"]} color={iconColor} /> }
        }
        actions={
          <XStack gap="$2" flexWrap="wrap" justifyContent="flex-end">
            {clearLabel !== undefined && saved !== null ? (
              <Button
                variant="ghost"
                label={clearLabel}
                onPress={clear}
                testID={testID ? `${testID}-clear` : undefined}
              />
            ) : null}
            <Button
              label={doneLabel}
              disabled={!complete}
              onPress={confirm}
              testID={testID ? `${testID}-done` : undefined}
            />
          </XStack>
        }
      >
        <YStack gap="$grid-gap">
          <ChoiceList label={monthLabel} heading={monthLabel} variant="chip">
            {months.slice(0, 12).map(function renderMonth(name, index) {
              const month = index + 1;

              function choose() {
                chooseMonth(month);
              }

              return (
                <Choice
                  key={month}
                  variant="chip"
                  label={name}
                  selected={draft.month === month}
                  onPress={choose}
                  testID={testID ? `${testID}-month-${month}` : undefined}
                />
              );
            })}
          </ChoiceList>
          {draft.month === null ? (
            <Text kind="caption" tone="muted">
              {monthFirstLabel}
            </Text>
          ) : (
            <ChoiceList label={dayLabel} heading={dayLabel} variant="chip">
              {days.map(function renderDay(day) {
                function choose() {
                  chooseDay(day);
                }

                return (
                  <Choice
                    key={day}
                    variant="chip"
                    label={String(day)}
                    selected={draft.day === day}
                    onPress={choose}
                    testID={testID ? `${testID}-day-${day}` : undefined}
                  />
                );
              })}
            </ChoiceList>
          )}
        </YStack>
      </Dialog>
    </YStack>
  );
}

BirthdayPicker.displayName = "BirthdayPicker";

/** «29 февраля», or the plain «29 месяц» when the screen passes no formatter. */
function formatBirthday(
  value: BirthdayValue,
  months: readonly string[],
  formatValue: ((value: BirthdayValue) => string) | undefined,
): string {
  if (formatValue) return formatValue(value);
  const month = months[value.month - 1];
  return month === undefined ? String(value.day) : `${value.day} ${month}`;
}
