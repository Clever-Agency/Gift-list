import { formatDate } from "@gift-list/contracts";
import { BottomSheet, Button, Dialog, Text, YStack } from "@gift-list/ui";
import { useMedia } from "@tamagui/core";
import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "use-intl";
import { ReserveDateField } from "@/reserve/reserve-date-field";
import { defaultDueOn } from "@/ui/reserve-confirm";

export type ReservationExtendDialogProps = {
  open: boolean;
  /** The holder's zone (`Me.timeZone`): the days of `min`/`max` are its days. */
  timeZone: string;
  /**
   * The reservation's current deadline (`ReservationCard.dueAt`). The dialog starts
   * from it, so «Продлить» never shortens the reservation by default; the day is
   * kept inside the `today … today + 30` window. Without it the default is
   * `today + 7`, as before.
   */
  currentDueOn?: string;
  busy?: boolean;
  /** «Выберите дату не позже {max}.» built from the server's `params.max`. */
  dateError?: string;
  onClose: () => void;
  onClosed?: () => void;
  onConfirm: (dueOn: string) => void;
};

/** A calendar day shifted by whole days; the same arithmetic as the reserve date. */
export function addCalendarDays(ymd: string, days: number): string {
  const [year, month, day] = ymd.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

/** Today in `timeZone` as `YYYY-MM-DD` — the first day a reservation may be extended to. */
export function todayInZone(timeZone: string, now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/**
 * CLE-124/S9b-3 (D-12, §10.2): «Продлить до…» is offered only until the deadline.
 * The deadline is the exclusive end of `dueAt` in the holder's zone, so the action
 * lives while that day has not passed (`dueAt >= today`); a phase other than
 * `ACTIVE` means the deadline is already behind us (`AWAITING_*`) or the
 * reservation is `GIVEN`. The server checks the same rule and answers
 * `RESERVATION_DUE_PASSED`.
 */
export function canExtendReservation(
  reservation: { dueAt: string; phase: "ACTIVE" | "AWAITING_GIVER" | "AWAITING_OWNER" | "GIVEN" },
  timeZone: string,
  now = new Date(),
): boolean {
  if (reservation.phase !== "ACTIVE") return false;
  return reservation.dueAt >= todayInZone(timeZone, now);
}

/**
 * Story 5.5 (AD-9, as Story 5.1): the extension range is today … today + 30 in the
 * holder's own zone. The server checks the same window and answers
 * `DUE_OUT_OF_RANGE` with `params.max`; the field's bounds keep a wrong day out of
 * the request in the first place.
 */
export function extendBounds(timeZone: string, now = new Date()) {
  const minDue = todayInZone(timeZone, now);
  return { minDue, maxDue: addCalendarDays(minDue, 30) };
}

/**
 * The day the sheet opens with (R1, CLE-119). With `currentDueOn` the holder's own
 * deadline is kept when it is still inside the window, otherwise it is clamped to
 * `[minDue, maxDue]`: the default confirm never shrinks the reservation and never
 * answers `DUE_OUT_OF_RANGE`. Without it the first day stays `today + 7`, the
 * behaviour the reserve confirm has always had.
 */
export function defaultExtendDueOn(
  timeZone: string,
  currentDueOn?: string,
  now = new Date(),
): string {
  const bounds = extendBounds(timeZone, now);
  if (!currentDueOn || !/^\d{4}-\d{2}-\d{2}$/.test(currentDueOn)) {
    return defaultDueOn(timeZone, now);
  }
  if (currentDueOn < bounds.minDue) return bounds.minDue;
  if (currentDueOn > bounds.maxDue) return bounds.maxDue;
  return currentDueOn;
}

/**
 * «Продлить до…» (Story 5.5, `EXPERIENCE.md` → Reservation actions): the same
 * sheet-or-dialog pair as the reserve confirm, one date and two buttons. `DueOn`
 * is the calendar day the holder picked; the server turns it into the exclusive
 * end of that day (AD-9) and answers with the updated card.
 *
 * `GIVEN` never opens this dialog: the card offers no extension there and the
 * server answers `CONFLICT` (Story 5.7 owns that phase).
 */
export function ReservationExtendDialog({
  open,
  timeZone,
  currentDueOn,
  busy,
  dateError,
  onClose,
  onClosed,
  onConfirm,
}: ReservationExtendDialogProps) {
  const t = useTranslations("app.reservations");
  const locale = useLocale();
  const compact = !useMedia().medium;
  const [dueOn, setDueOn] = useState(function startFrom() {
    return defaultExtendDueOn(timeZone, currentDueOn);
  });

  const bounds = useMemo(
    function computeBounds() {
      return extendBounds(timeZone);
    },
    [timeZone],
  );

  // «Не позже 20.12.2026»: the caption keeps the year (DECISION 2026-11-18).
  const maxCaption = formatDate(bounds.maxDue, locale);

  function handleConfirm() {
    onConfirm(dueOn);
  }

  const body = (
    <YStack gap="$1">
      <ReserveDateField
        dueOn={dueOn}
        minDue={bounds.minDue}
        maxDue={bounds.maxDue}
        label={t("extendDateLabel")}
        hint={t("extend")}
        caption={t("extendCaption", { max: maxCaption })}
        dateError={dateError}
        required
        onChange={setDueOn}
      />
      {/* CLE-124/S9b-3 (§10.3): the line under the date names the release run-off. */}
      <Text kind="caption" tone="muted">
        {t("dueNote")}
      </Text>
    </YStack>
  );

  const actions = (
    <>
      <Button label={t("extendCancel")} variant="ghost" onPress={onClose} disabled={busy} />
      <Button label={t("extendConfirm")} onPress={handleConfirm} disabled={busy} busy={busy} />
    </>
  );

  const heading = t("extend");

  if (compact) {
    return (
      <BottomSheet open={open} title={heading} onClose={onClose} onClosed={onClosed} actions={actions}>
        {body}
      </BottomSheet>
    );
  }

  return (
    <Dialog open={open} title={heading} onClose={onClose} onClosed={onClosed} actions={actions}>
      {body}
    </Dialog>
  );
}

ReservationExtendDialog.displayName = "ReservationExtendDialog";
