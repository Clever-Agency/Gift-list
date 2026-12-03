import "server-only";

import {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  type CustomTagApproval,
  type CustomTagQueueItem,
  type TagCatalogItem,
} from "@gift-list/contracts";
import { prisma } from "@/db/client";
import { Prisma } from "@/db/generated/client";
import {
  compareTagCatalogSlugs,
  customTagRowIdsToLink,
  groupCustomTagQueue,
  normalizeCustomTagText,
  toTagCatalogItem,
  type TagCatalogRow,
} from "@/domain/tag";

const tagModerationLockKey = "gift-list:tag-moderation";

// Every read after waiting for the lock must see the preceding commit.
export const tagModerationTransactionOptions = { isolationLevel: "ReadCommitted" } as const;

// Multiple wishes can save tags concurrently. Moderation waits for those writes
// to commit, and later saves wait for moderation before resolving their tags.
export async function lockTagModerationForSave(tx: Prisma.TransactionClient): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(hashtextextended(${tagModerationLockKey}, 0))`;
}

async function lockTagModerationForDecision(tx: Prisma.TransactionClient): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${tagModerationLockKey}, 0))`;
}

/**
 * Story 10.2 / AD-22: what one normalized text was decided to. Only the
 * moderation store and the custom-tag write path read it; nothing reaches a
 * client.
 */
export type CustomTagDecisionRow = {
  /**
   * CLE-157/D-83: DELETED marks a text the ADMIN removed from every wish. It
   * behaves like REJECTED on the write path (never linked to a catalog tag) and
   * is refused on input by the tag store; the type stays narrow so no reader
   * has to remember the moderation states.
   */
  readonly decision: "APPROVED" | "REJECTED" | "DELETED";
  readonly tagId: string | null;
};

/**
 * Decisions for the given custom texts, keyed by the normalized text. The write
 * path calls this for every gift with a custom tag, so a text approved earlier
 * is linked to its catalog tag immediately; a rejected one stays custom. An
 * empty input reads nothing.
 *
 * Both save paths read through the transaction that holds the shared lock.
 */
export async function readCustomTagDecisions(
  db: Prisma.TransactionClient,
  texts: readonly string[],
): Promise<Map<string, CustomTagDecisionRow>> {
  if (texts.length === 0) return new Map();

  const keys = Array.from(
    new Set(
      texts.map(function normalize(text) {
        return normalizeCustomTagText(text);
      }),
    ),
  ).filter(function isNotEmpty(key) {
    return key !== "";
  });
  if (keys.length === 0) return new Map();

  const rows = await db.customTagModeration.findMany({
    where: { normalizedText: { in: keys } },
    select: { normalizedText: true, decision: true, tagId: true },
  });

  return new Map(
    rows.map(function decisionEntry(row) {
      return [row.normalizedText, { decision: row.decision, tagId: row.tagId }];
    }),
  );
}

/**
 * Story 10.2: the `/admin/tags` queue. Every undecided custom text on wishes
 * that are not `SECRET` (AD-22 keeps secret wishes out of every admin view),
 * grouped by the normalized text. The read carries no owner, wish id or title.
 *
 * Archived wishes are counted: their rows still exist and a decision must cover
 * them too, otherwise their text could never become a catalog tag. Deleted wishes
 * leave no rows (the tag rows cascade with the gift).
 *
 * Prisma cannot group by a value computed in JS, so the rows are read and
 * grouped in the domain. A moderation queue is a few hundred texts at most; a
 * database index on `lower(customText)` would be the next step if it grows.
 */
export async function listCustomTagQueue(): Promise<CustomTagQueueItem[]> {
  const [rows, decisions] = await Promise.all([
    prisma.giftTag.findMany({
      where: {
        tagId: null,
        customText: { not: null },
        gift: { visibility: { not: "SECRET" } },
      },
      select: { giftId: true, customText: true },
    }),
    prisma.customTagModeration.findMany({ select: { normalizedText: true } }),
  ]);

  return groupCustomTagQueue(
    rows,
    decisions.map(function decidedText(row) {
      return row.normalizedText;
    }),
  );
}

/**
 * Story 10.2 (AD-27): the catalog tags an ADMIN can approve into. Reuses the
 * catalog mapping of `GET /api/v1/tags` and resolves the caption in
 * `DEFAULT_LOCALE`, because the admin panel is Russian-only today. A row without
 * a usable caption is left out, exactly like the public catalog.
 */
export async function listTagCatalogForAdmin(): Promise<TagCatalogItem[]> {
  const rows: TagCatalogRow[] = await prisma.tag.findMany({
    select: {
      id: true,
      slug: true,
      labels: true,
      translations: { select: { locale: true, label: true } },
    },
  });

  return rows
    .map(function mapRow(row) {
      return toTagCatalogItem(row, DEFAULT_LOCALE);
    })
    .filter(function hasLabel(tag) {
      return tag.label !== "";
    })
    .sort(compareTagCatalogSlugs);
}

/** Approval outcomes a server action turns into the AD-12 envelope. */
export type ApproveCustomTagOutcome =
  | { readonly ok: true; readonly tagId: string; readonly linkedTags: number }
  | {
      readonly ok: false;
      readonly reason: "ALREADY_DECIDED" | "SLUG_TAKEN" | "TAG_MISSING" | "EMPTY_TEXT";
    };

/** Rejection outcomes; rejection never touches a `GiftTag` row. */
export type RejectCustomTagOutcome =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: "ALREADY_DECIDED" | "EMPTY_TEXT" };

/**
 * Story 10.2: approve one queue text — into a new catalog tag (`slug` plus a
 * caption for every supported language) or into an existing one. One transaction:
 * the decision row, the catalog tag and every matching `GiftTag` row.
 *
 * Linking sets `tagId` and `aggregateEligible = true` and keeps `customText`:
 * the wish card then shows the catalog label (see `toGiftTag`), and user text is
 * not deleted. A wish that already has the catalog tag is skipped, and so is a
 * second case variant of the same text on one wish — both would violate
 * `(giftId, tagId)`. Those rows stay custom-only, but the decision hides their
 * text from the queue.
 *
 * A second decision on the same text is refused (`ALREADY_DECIDED`), whether it
 * arrives from a stale screen or concurrently: the UNIQUE index on
 * `normalizedText` rejects the loser and the transaction leaves no half-written
 * tag behind.
 */
export async function approveCustomTag(
  input: CustomTagApproval,
): Promise<ApproveCustomTagOutcome> {
  const normalizedText = normalizeCustomTagText(input.normalizedText);
  if (normalizedText === "") return { ok: false, reason: "EMPTY_TEXT" };

  try {
    return await prisma.$transaction(async function approve(tx) {
      await lockTagModerationForDecision(tx);
      const decided = await tx.customTagModeration.findUnique({
        where: { normalizedText },
        select: { id: true },
      });
      if (decided !== null) return { ok: false as const, reason: "ALREADY_DECIDED" as const };

      let tagId: string;
      if (input.mode === "existing") {
        const tag = await tx.tag.findUnique({
          where: { id: input.tagId },
          select: { id: true },
        });
        if (tag === null) return { ok: false as const, reason: "TAG_MISSING" as const };
        tagId = tag.id;
      } else {
        const clash = await tx.tag.findUnique({
          where: { slug: input.slug },
          select: { id: true },
        });
        if (clash !== null) return { ok: false as const, reason: "SLUG_TAKEN" as const };

        const created = await tx.tag.create({
          data: {
            slug: input.slug,
            // AD-27: every supported language gets its `TagTranslation` row. The
            // JSON column stays until the contract migration, so the old reader
            // and the expand migration see the same labels.
            labels: input.labels,
            translations: {
              create: SUPPORTED_LOCALES.map(function toTranslation(locale) {
                return { locale, label: input.labels[locale] };
              }),
            },
          },
          select: { id: true },
        });
        tagId = created.id;
      }

      const rows = await tx.giftTag.findMany({
        where: { tagId: null, customText: { not: null } },
        select: { id: true, giftId: true, customText: true },
      });
      const giftsWithTag =
        rows.length === 0
          ? []
          : await tx.giftTag.findMany({
              where: {
                tagId,
                giftId: {
                  in: Array.from(
                    new Set(
                      rows.map(function giftIdOf(row) {
                        return row.giftId;
                      }),
                    ),
                  ),
                },
              },
              select: { giftId: true },
            });

      const ids = customTagRowIdsToLink(
        rows,
        normalizedText,
        new Set(
          giftsWithTag.map(function giftIdOf(row) {
            return row.giftId;
          }),
        ),
      );
      if (ids.length > 0) {
        await tx.giftTag.updateMany({
          where: { id: { in: ids } },
          data: { tagId, aggregateEligible: true },
        });
      }

      await tx.customTagModeration.create({
        data: { normalizedText, decision: "APPROVED", tagId },
      });

      return { ok: true as const, tagId, linkedTags: ids.length };
    }, tagModerationTransactionOptions);
  } catch (error) {
    if (isUniqueViolation(error)) {
      const decided = await prisma.customTagModeration.findUnique({
        where: { normalizedText },
        select: { id: true },
      });
      if (decided !== null) return { ok: false, reason: "ALREADY_DECIDED" };
      // The only other unique key here is the catalog slug.
      return { ok: false, reason: input.mode === "new" ? "SLUG_TAKEN" : "ALREADY_DECIDED" };
    }
    throw error;
  }
}

/**
 * Story 10.2: reject one queue text. Only the decision row is written: every
 * `GiftTag` row keeps its text and `aggregateEligible = false`, so the caption
 * stays on the wishes and never enters aggregates. A repeated decision is
 * refused, not overwritten.
 */
export async function rejectCustomTag(normalizedText: string): Promise<RejectCustomTagOutcome> {
  const key = normalizeCustomTagText(normalizedText);
  if (key === "") return { ok: false, reason: "EMPTY_TEXT" };

  try {
    await prisma.customTagModeration.create({
      data: { normalizedText: key, decision: "REJECTED" },
    });
    return { ok: true };
  } catch (error) {
    if (isUniqueViolation(error)) return { ok: false, reason: "ALREADY_DECIDED" };
    throw error;
  }
}

/** Deletion outcomes a server action turns into the AD-12 envelope. */
export type DeleteCustomTagOutcome =
  | { readonly ok: true; readonly removedTags: number }
  | { readonly ok: false; readonly reason: "ALREADY_DECIDED" | "EMPTY_TEXT" };

async function deleteCustomTagRows(
  tx: Prisma.TransactionClient,
  normalizedTexts: ReadonlySet<string>,
): Promise<number> {
  if (normalizedTexts.size === 0) return 0;

  // Use the same normalization as the queue and the save path.
  const rows = await tx.giftTag.findMany({
    where: { tagId: null, customText: { not: null } },
    select: { id: true, customText: true },
  });
  const ids = rows.flatMap(function matchingRowId(row) {
    return row.customText !== null && normalizedTexts.has(normalizeCustomTagText(row.customText))
      ? [row.id]
      : [];
  });
  if (ids.length === 0) return 0;

  const { count } = await tx.giftTag.deleteMany({ where: { id: { in: ids } } });
  return count;
}

/**
 * Story 10.4 / D-83: delete one custom tag text from every wish. One transaction:
 * the decision row (`DELETED`) and the `GiftTag` rows of every matching spelling,
 * including rows of `SECRET` wishes — the admin never sees those wishes, but the
 * text must leave them too. Nothing is notified, and no other gift field is
 * touched: only the tag rows go.
 *
 * A text that already has any decision is refused: the queue hides decided
 * lines, so this is a stale screen. An approved text is removed by deleting its
 * catalog tag, not here.
 */
export async function deleteCustomTag(normalizedText: string): Promise<DeleteCustomTagOutcome> {
  const key = normalizeCustomTagText(normalizedText);
  if (key === "") return { ok: false, reason: "EMPTY_TEXT" };

  try {
    return await prisma.$transaction(async function removeText(tx) {
      await lockTagModerationForDecision(tx);
      const decided = await tx.customTagModeration.findUnique({
        where: { normalizedText: key },
        select: { id: true },
      });
      if (decided !== null) return { ok: false as const, reason: "ALREADY_DECIDED" as const };

      const removedTags = await deleteCustomTagRows(tx, new Set([key]));
      await tx.customTagModeration.create({
        data: { normalizedText: key, decision: "DELETED" },
      });

      return { ok: true as const, removedTags };
    }, tagModerationTransactionOptions);
  } catch (error) {
    // A concurrent decision on the same text won the unique index.
    if (isUniqueViolation(error)) return { ok: false, reason: "ALREADY_DECIDED" };
    throw error;
  }
}

/** Catalog deletion outcomes; a missing id is a stale screen, not a crash. */
export type DeleteCatalogTagOutcome =
  | { readonly ok: true; readonly removedTags: number }
  | { readonly ok: false; readonly reason: "TAG_MISSING" };

/**
 * Story 10.4 / D-83: delete one catalog tag. One transaction: every `GiftTag`
 * row of that tag, the custom-only rows left unlinked at approval, the
 * moderation decisions, and the catalog tag with its translations. Decisions
 * become `DELETED` with no tag id, so approved texts cannot be added again.
 * Owners are not notified.
 */
export async function deleteCatalogTag(tagId: string): Promise<DeleteCatalogTagOutcome> {
  try {
    return await prisma.$transaction(async function removeTag(tx) {
      await lockTagModerationForDecision(tx);
      const tag = await tx.tag.findUnique({ where: { id: tagId }, select: { id: true } });
      if (tag === null) return { ok: false as const, reason: "TAG_MISSING" as const };

      // `GiftTag.tag` is Restrict and `CustomTagModeration.tag` is Restrict:
      // both references go before the catalog row itself.
      const { count } = await tx.giftTag.deleteMany({ where: { tagId } });
      const decisions = await tx.customTagModeration.updateManyAndReturn({
        where: { tagId },
        data: { decision: "DELETED", tagId: null },
        select: { normalizedText: true },
      });
      const normalizedTexts = new Set(
        decisions.map(function approvedText(decision) {
          return decision.normalizedText;
        }),
      );
      const unlinkedCount = await deleteCustomTagRows(tx, normalizedTexts);
      await tx.tag.delete({ where: { id: tagId } });

      return { ok: true as const, removedTags: count + unlinkedCount };
    }, tagModerationTransactionOptions);
  } catch (error) {
    // Cover a catalog removal outside the moderation path.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return { ok: false, reason: "TAG_MISSING" };
    }
    throw error;
  }
}

/** PostgreSQL unique violation, as Prisma reports it. */
function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}
