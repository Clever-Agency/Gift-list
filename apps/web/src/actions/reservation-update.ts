import "server-only";

import {
  formatDate,
  negotiateLocale,
  preferredFromAcceptLanguage,
  reservationActionBodySchema,
  reservationCardSchema,
  type ActionResult,
  type ReservationActionBody,
  type ReservationCard,
  type SupportedLocale,
} from "@gift-list/contracts";
import { prisma } from "@/db/client";
import type { Prisma } from "@/db/generated/client";
import {
  canExtendReservation,
  canSetReservationAttributes,
  canSetReservationBought,
  type ReservationPhase,
} from "@/domain/gift-status";
import {
  toReservationCard,
  type ReservationCardRow,
} from "@/domain/reservation-card";
import {
  isDueOnInRange,
  maxReserveDueOn,
  reservationDueAtFromDueOn,
} from "@/domain/reservation-due";
import { firstIssueField } from "@/lib/api-v1";
import { auth } from "@/lib/auth";
import { runGiftStatusTransaction } from "@/lib/gift-status-store";
import { relationshipReader } from "@/lib/relationships";
import { canonicalTimeZone, storedTimeZone } from "@/lib/time-zone";

const unauthenticated = {
  ok: false as const,
  code: "UNAUTHENTICATED" as const,
  message: "Authentication required",
};

/**
 * Story 5.5 (AD-7, AD-12): one body for every refusal a non-holder can get. An
 * unknown id, a wish reserved by somebody else and a wish that was never
 * reserved are indistinguishable, so the route never hints that a reservation
 * existed or who holds it.
 */
const notFound = {
  ok: false as const,
  code: "NOT_FOUND" as const,
  message: "Gift not found",
};

/**
 * Story 5.5: the holder's own row is no longer a live reservation (the owner
 * closed or released it, or the extension lost to `GIVEN`) or two actions raced.
 * No `reason`: the client re-reads the list and shows what actually happened.
 */
const conflict = {
  ok: false as const,
  code: "CONFLICT" as const,
  message: "The reservation cannot be changed",
};

/**
 * CLE-124/S9b-2: the deadline passed, so «Продлить до…» is refused, while the
 * reservation itself stays and the remaining actions are unaffected.
 */
const duePassed = {
  ok: false as const,
  code: "CONFLICT" as const,
  message: "The reservation deadline has passed",
  reason: "RESERVATION_DUE_PASSED" as const,
};

/**
 * D-80 (FR-64, AD-9): «Купил» is one-way. A body that asks to clear the mark is
 * refused with its own reason, so an old client shows «Отметку нельзя снять»
 * instead of the generic conflict, and `bought` stays `true`.
 */
const boughtIrreversible = {
  ok: false as const,
  code: "CONFLICT" as const,
  message: "The bought mark cannot be cleared",
  reason: "RESERVATION_BOUGHT_IRREVERSIBLE" as const,
};

function validation(field?: string) {
  return {
    ok: false as const,
    code: "VALIDATION" as const,
    message: "Invalid input",
    ...(field ? { field } : {}),
  };
}

/** The columns the preflight and the lost-CAS re-read need; nothing else is read. */
const reservationUpdateSelect = {
  id: true,
  status: true,
  reservedById: true,
  reservationPhase: true,
  // CLE-124/S9b-2: the extension is allowed only while the deadline is ahead.
  reservationDueAt: true,
} satisfies Prisma.GiftSelect;

/**
 * The closed card set plus the four fields `canOpenGift` decides on. Selecting
 * exactly these columns keeps tags, link, `listToken` and the holder's own name
 * out of the response (AD-7, AD-12); the description and the price reach the card
 * only while `canOpenGift` is `true` (Story 5.9, D-84).
 */
const reservationCardSelect = {
  id: true,
  status: true,
  title: true,
  titleSnapshotOnReserve: true,
  description: true,
  reservationDueAt: true,
  reservationTimeZone: true,
  reservationPhase: true,
  reservationBought: true,
  holderVisibleToOwner: true,
  holderVisibleToOthers: true,
  visibility: true,
  archivedAt: true,
  priceAmount: true,
  priceCurrency: true,
  reservedById: true,
  list: { select: { ownerId: true, owner: { select: { nick: true } } } },
} satisfies Prisma.GiftSelect;

/** The row the preflight and the lost-CAS classification read. */
export type ReservationUpdateRow = {
  readonly status: "OPEN" | "RESERVED" | "CLOSED";
  readonly reservedById: string | null;
  readonly reservationPhase: ReservationPhase | null;
  /** CLE-124/S9b-2: optional for callers that never extend (bought/visibility/given). */
  readonly reservationDueAt?: Date | null;
};

/**
 * The one verdict of a `PATCH`; `DUE_PASSED` refuses an extension after the
 * deadline, `BOUGHT_IRREVERSIBLE` refuses a request to clear «Купил» (D-80).
 */
export type ReservationUpdateVerdict =
  | "ok"
  | "NOT_FOUND"
  | "CONFLICT"
  | "DUE_PASSED"
  | "BOUGHT_IRREVERSIBLE";

/**
 * Story 5.5: the one classification of a row for a `PATCH` of the holder.
 *
 * `NOT_FOUND` covers an unknown wish, a wish reserved by somebody else and a row
 * that already lost its holder — all three stay byte-identical, so the route
 * cannot be used to probe who holds what (AD-7, AD-12). `CONFLICT` is a
 * reservation of this actor that is not live anymore (the owner released or
 * closed the wish), and the same verdict stands for an extension that would
 * leave `GIVEN`: the promise is final for the deadline, and an extension would
 * silently restart its timers.
 *
 * CLE-124/S9b-2: an extension after the deadline is refused with its own
 * `DUE_PASSED` verdict, so the client can say «Срок брони прошёл — продлить уже
 * нельзя» instead of a generic conflict. The wish and the reservation are not
 * touched; «Подарил», «Купил» and the release stay available.
 *
 * D-80 (FR-64): `bought` is one-way. `value: true` passes (a repeated press is an
 * idempotent success), `value: false` answers `BOUGHT_IRREVERSIBLE` and the mark
 * stays `true`. `given` is irreversible by construction: no action moves a
 * `GIVEN` phase back, and an extension from it is a plain `CONFLICT`.
 *
 * The same function classifies the result of a lost CAS, so the preflight and the
 * race answer with one vocabulary.
 */
export function reservationUpdateResult(
  row: ReservationUpdateRow | null,
  actorId: string,
  action: ReservationActionBody["action"],
  now: Date = new Date(),
  value: boolean = true,
): ReservationUpdateVerdict {
  if (row === null) return "NOT_FOUND";
  if (row.reservedById !== actorId) return "NOT_FOUND";
  if (!canSetReservationAttributes(row)) return "CONFLICT";
  // D-80: only `false → true`. A clear request is refused before any write.
  if (action === "bought" && !canSetReservationBought(row, value)) {
    return "BOUGHT_IRREVERSIBLE";
  }
  if (action === "extend" && !canExtendReservation({ ...row, reservationDueAt: row.reservationDueAt ?? null }, now)) {
    return row.reservationPhase === null || row.reservationPhase === "GIVEN"
      ? "CONFLICT"
      : "DUE_PASSED";
  }
  return "ok";
}

/**
 * The selected row on its way to the mapper: three reservation columns are
 * nullable in the database, and a `RESERVED` row without them is an anomaly the
 * caller skips instead of mapping.
 */
type StoredCardRow = Omit<
  ReservationCardRow,
  "reservationDueAt" | "reservationPhase" | "reservedById"
> & {
  readonly reservationDueAt: Date | null;
  readonly reservationPhase: ReservationPhase | null;
  readonly reservedById: string | null;
};

function reservationCardRow(row: StoredCardRow): ReservationCardRow | null {
  const { reservationDueAt, reservationPhase, reservedById } = row;
  if (
    reservationDueAt === null ||
    reservationPhase === null ||
    reservedById === null
  ) {
    return null;
  }
  return { ...row, reservationDueAt, reservationPhase, reservedById };
}

function requestLocale(headers: Headers): SupportedLocale {
  return negotiateLocale(preferredFromAcceptLanguage(headers.get("accept-language")));
}

/**
 * Story 5.5 (FR-25, FR-29…FR-31, AD-7, AD-8, AD-9): one action per request on
 * the holder's own reservation — `extend`, `bought`, `visibility` or `given`
 * (CLE-124/S9b-2). Every write goes through `GiftStatusService`, the only writer
 * of the reservation columns, and the answer is the updated reservation card
 * (not `{ id }`): an extension changes the deadline, the phase and its moment at
 * once, so the client replaces the card instead of re-reading the list.
 *
 * Visibility, friendship and a block are deliberately not checked: after an
 * unfriend or a block the holder keeps control of the reservation (A-14), so the
 * action still passes and only `canOpenGift` on the returned card turns `false`.
 *
 * D-80 (FR-64): «Купил» is one-way — this use-case accepts only `value: true`
 * and answers `CONFLICT`/`RESERVATION_BOUGHT_IRREVERSIBLE` for a clear request;
 * «Подарил» has no reverse action at all. The store repeats both rules in its
 * CAS, so the action is not the only gate.
 *
 * The status is never touched, so no audit line is written (NFR-6 audits a status
 * transition only; Story 5.5 has none).
 */
export async function updateMyReservation(
  headers: Headers,
  giftId: string,
  body: unknown,
): Promise<ActionResult<ReservationCard>> {
  const session = await auth.api.getSession({ headers });
  if (!session) return unauthenticated;

  const parsed = reservationActionBodySchema.safeParse(body);
  if (!parsed.success) return validation(firstIssueField(parsed.error));

  // A blank id cannot name a row; answer like an unknown one instead of querying.
  if (giftId.trim() === "") return notFound;

  const actorId = session.user.id;
  const now = new Date();
  const stored = await prisma.gift.findFirst({
    where: { id: giftId },
    select: reservationUpdateSelect,
  });

  const verdict = reservationUpdateResult(
    stored,
    actorId,
    parsed.data.action,
    now,
    parsed.data.action === "bought" ? parsed.data.value : undefined,
  );
  if (verdict === "NOT_FOUND") return notFound;
  if (verdict === "DUE_PASSED") return duePassed;
  if (verdict === "BOUGHT_IRREVERSIBLE") return boughtIrreversible;
  if (verdict === "CONFLICT") return conflict;

  let outcome: "success" | "lost";

  if (parsed.data.action === "extend") {
    // The chosen day is validated in the holder's own zone, exactly as in Story
    // 5.1: a fresh zone snapshot rides with the write, and `max` is the answer in
    // the request language.
    const { dueOn } = parsed.data;
    const user = await prisma.user.findUnique({
      where: { id: actorId },
      select: { timeZone: true },
    });
    const timeZone = canonicalTimeZone(storedTimeZone(user?.timeZone) ?? null);

    if (!isDueOnInRange(dueOn, timeZone, now)) {
      const max = formatDate(maxReserveDueOn(timeZone, now), requestLocale(headers), {
        timeZone,
      });
      return {
        ok: false,
        code: "VALIDATION",
        message: "Due date out of range",
        reason: "DUE_OUT_OF_RANGE",
        params: { max },
      };
    }

    const dueAt = reservationDueAtFromDueOn(dueOn, timeZone);
    outcome = await runGiftStatusTransaction(function extendHolderReservation(service) {
      return service.extendReservation(giftId, actorId, { dueAt, timeZone, at: now });
    });
  } else if (parsed.data.action === "bought") {
    const { value } = parsed.data;
    outcome = await runGiftStatusTransaction(function setHolderBought(service) {
      return service.setReservationBought(giftId, actorId, { value });
    });
  } else if (parsed.data.action === "given") {
    // CLE-124/S9b-2 (Story 5.7): «Подарил» only moves the phase, so it runs
    // through the same seam as the attributes. A repeat in `GIVEN` is a success.
    outcome = await runGiftStatusTransaction(function markGiven(service) {
      return service.markReservationGiven(giftId, actorId, now);
    });
  } else {
    // CLE-124/D-49: the owner switch is gone; a `holderVisibleToOwner` sent by an
    // older client is ignored and the store always writes `false`.
    const { holderVisibleToOthers } = parsed.data;
    outcome = await runGiftStatusTransaction(function setHolderVisibility(service) {
      return service.setReservationVisibility(giftId, actorId, {
        holderVisibleToOthers,
      });
    });
  }

  if (outcome === "lost") {
    // The race is decided on a fresh read of the holder's own rows: gone means
    // NOT_FOUND, still there but not live means CONFLICT. Nothing was written.
    const after = await prisma.gift.findFirst({
      where: { id: giftId },
      select: reservationUpdateSelect,
    });
    const afterVerdict = reservationUpdateResult(
      after,
      actorId,
      parsed.data.action,
      now,
      parsed.data.action === "bought" ? parsed.data.value : undefined,
    );
    if (afterVerdict === "NOT_FOUND") return notFound;
    if (afterVerdict === "DUE_PASSED") return duePassed;
    if (afterVerdict === "BOUGHT_IRREVERSIBLE") return boughtIrreversible;
    return conflict;
  }

  const fresh = await prisma.gift.findFirst({
    where: { id: giftId },
    select: reservationCardSelect,
  });
  // The CAS proved the write, but a release and a new reservation could still
  // land in between: a card of somebody else's reservation is never the answer.
  if (fresh === null || fresh.reservedById !== actorId) return notFound;

  const row = reservationCardRow(fresh);
  if (row === null) {
    // A live reservation without a phase, a deadline or a holder is a data
    // anomaly: log the id only (never a title) and keep the failure invisible.
    console.warn(`reservation-update: incomplete reservation ${giftId}`);
    return notFound;
  }

  const relations = await relationshipReader.relationsBetween(actorId, fresh.list.ownerId);
  return {
    ok: true,
    data: reservationCardSchema.parse(toReservationCard(row, relations)),
  };
}
