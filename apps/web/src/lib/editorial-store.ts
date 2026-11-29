import "server-only";

import type {
  EditorialCollectionAdminDetail,
  EditorialCollectionAdminSummary,
  EditorialCollectionDetail,
  EditorialCollectionInput,
  EditorialCollectionSummary,
  EditorialItemDetail,
  EditorialItemInput,
  EditorialTranslationInput,
} from "@gift-list/contracts";
import { prisma } from "@/db/client";
import { Prisma } from "@/db/generated/client";
import {
  baseTranslation,
  canPublishCollection,
  isCollectionTranslated,
  nextItemPosition,
  orderedItemIds,
  planTranslationWrites,
  toAdminDetail,
  toAdminSummary,
  toCollectionSummary,
  visibleCollectionDetail,
  visibleItemDetail,
  type EditorialItemWithPublication,
} from "@/domain/editorial";

/** Columns of one translation row: the chain needs the locale, the app the text. */
const translationTextSelect = {
  locale: true,
  title: true,
  description: true,
  updatedAt: true,
} as const;

/** Only the locale, for the publication gate of an idea. */
const translationLocaleSelect = { locale: true } as const;

/**
 * Columns of one idea (AD-22, Story 10.1). The app never receives `position`
 * (its read is already ordered), the admin panel does; timestamps stay in the
 * database. `translations` carries the per-language text (AD-31, CLE-157).
 */
const itemSelect = {
  id: true,
  title: true,
  description: true,
  linkUrl: true,
  imageUrl: true,
  position: true,
  translations: { select: translationTextSelect },
} as const;

/** Columns the `/admin` table needs: the card fields, the count and the state. */
const adminListSelect = {
  id: true,
  title: true,
  description: true,
  coverImageUrl: true,
  publishedAt: true,
  updatedAt: true,
  translations: { select: translationTextSelect },
  _count: { select: { items: true } },
} as const;

/**
 * Story 10.1: the table shows when the collection last changed, and changing
 * an idea is a change of its collection. Prisma's `@updatedAt` only touches the
 * row being written, so every idea mutation bumps this stamp explicitly.
 */
async function touchCollection(collectionId: string): Promise<void> {
  await prisma.editorialCollection.updateMany({
    where: { id: collectionId },
    data: { updatedAt: new Date() },
  });
}

/** The rows a create writes: only languages that already carry a title. */
function translationCreateRows(input: readonly EditorialTranslationInput[]) {
  return input
    .filter(function hasTitle(translation) {
      return translation.title.trim() !== "";
    })
    .map(function toRow(translation) {
      return {
        locale: translation.locale,
        title: translation.title.trim(),
        description: translation.description ?? null,
      };
    });
}

/**
 * AD-31 (Story 10.3): writes only the languages that changed, so the stamp of an
 * untouched translation survives and the "outdated" mark stays honest. An empty
 * title removes the row of a supported language; a locale the form does not send
 * is left alone.
 */
async function writeCollectionTranslations(
  tx: Prisma.TransactionClient,
  collectionId: string,
  input: readonly EditorialTranslationInput[],
): Promise<void> {
  const stored = await tx.editorialCollectionTranslation.findMany({
    where: { collectionId },
    select: { locale: true, title: true, description: true },
  });
  const plan = planTranslationWrites(stored, input);

  for (const row of plan.upserts) {
    await tx.editorialCollectionTranslation.upsert({
      where: { collectionId_locale: { collectionId, locale: row.locale } },
      create: { collectionId, locale: row.locale, title: row.title, description: row.description },
      update: { title: row.title, description: row.description },
    });
  }
  if (plan.deletes.length > 0) {
    await tx.editorialCollectionTranslation.deleteMany({
      where: { collectionId, locale: { in: [...plan.deletes] } },
    });
  }
}

/** The same rule for the ideas of a collection (AD-31, Story 10.3). */
async function writeItemTranslations(
  tx: Prisma.TransactionClient,
  itemId: string,
  input: readonly EditorialTranslationInput[],
): Promise<void> {
  const stored = await tx.editorialItemTranslation.findMany({
    where: { itemId },
    select: { locale: true, title: true, description: true },
  });
  const plan = planTranslationWrites(stored, input);

  for (const row of plan.upserts) {
    await tx.editorialItemTranslation.upsert({
      where: { itemId_locale: { itemId, locale: row.locale } },
      create: { itemId, locale: row.locale, title: row.title, description: row.description },
      update: { title: row.title, description: row.description },
    });
  }
  if (plan.deletes.length > 0) {
    await tx.editorialItemTranslation.deleteMany({
      where: { itemId, locale: { in: [...plan.deletes] } },
    });
  }
}

/**
 * Story 10.1: everything `/admin` lists, newest first — drafts and published
 * collections alike. `_count.items` is the number the table shows, so the list
 * does not load every idea. `id` keeps the order stable for equal timestamps.
 */
export async function listEditorialCollectionsForAdmin(): Promise<
  EditorialCollectionAdminSummary[]
> {
  const rows = await prisma.editorialCollection.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: adminListSelect,
  });
  return rows.map(function toSummary(row) {
    return toAdminSummary(row, row._count.items);
  });
}

/** One collection with its ideas in the stored order, or `null` if it is gone. */
export async function getEditorialCollectionForAdmin(
  id: string,
): Promise<EditorialCollectionAdminDetail | null> {
  const row = await prisma.editorialCollection.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      description: true,
      coverImageUrl: true,
      publishedAt: true,
      updatedAt: true,
      translations: { select: translationTextSelect },
      items: {
        orderBy: [{ position: "asc" }, { id: "asc" }],
        select: itemSelect,
      },
    },
  });
  if (row === null) return null;
  return toAdminDetail(row);
}

/**
 * Story 10.1 / Story 10.3: a new collection is a draft — `publishedAt` stays
 * `null`. The base language fills the legacy columns until the contract
 * migration, and every language with a title gets its translation row.
 */
export async function createEditorialCollection(
  input: EditorialCollectionInput,
): Promise<EditorialCollectionAdminDetail> {
  const base = baseTranslation(input.translations);
  if (base === null) throw new Error("The default language needs a title");

  const row = await prisma.editorialCollection.create({
    data: {
      title: base.title,
      description: base.description ?? null,
      coverImageUrl: input.coverImageUrl ?? null,
      translations: { create: translationCreateRows(input.translations) },
    },
    select: {
      id: true,
      title: true,
      description: true,
      coverImageUrl: true,
      publishedAt: true,
      updatedAt: true,
      translations: { select: translationTextSelect },
      items: {
        orderBy: [{ position: "asc" }, { id: "asc" }],
        select: itemSelect,
      },
    },
  });
  return toAdminDetail(row);
}

/**
 * Story 10.1 / Story 10.3: the edit form sends the whole card and every
 * language, so an absent description or cover clears the stored one, an empty
 * title removes that language and an untouched language keeps its stamp. A
 * missing id answers `null` (the action turns it into `NOT_FOUND`).
 */
export async function updateEditorialCollection(
  id: string,
  input: EditorialCollectionInput,
): Promise<EditorialCollectionAdminDetail | null> {
  const base = baseTranslation(input.translations);
  if (base === null) throw new Error("The default language needs a title");

  const updated = await prisma.$transaction(async function save(tx) {
    const { count } = await tx.editorialCollection.updateMany({
      where: { id },
      data: {
        title: base.title,
        description: base.description ?? null,
        coverImageUrl: input.coverImageUrl ?? null,
      },
    });
    if (count === 0) return false;

    await writeCollectionTranslations(tx, id, input.translations);
    return true;
  });
  if (!updated) return null;
  return getEditorialCollectionForAdmin(id);
}

/**
 * Story 10.1: deleting a collection deletes its ideas (`onDelete: Cascade`),
 * and its publication with it. A foreign id removes nothing.
 */
export async function deleteEditorialCollection(id: string): Promise<boolean> {
  const { count } = await prisma.editorialCollection.deleteMany({ where: { id } });
  return count > 0;
}

/**
 * Story 10.1 / Story 10.3: a new idea joins the end of the collection. The base
 * language fills the legacy columns; every language with a title gets its row.
 *
 * The advisory lock on the collection id serializes two simultaneous appends,
 * so both cannot read the same last position and get the same one (the same
 * plain PostgreSQL tool `personal-dates-store` uses). A missing collection
 * inserts nothing and answers `null`.
 */
export async function createEditorialItem(
  collectionId: string,
  input: EditorialItemInput,
): Promise<EditorialCollectionAdminDetail | null> {
  const base = baseTranslation(input.translations);
  if (base === null) throw new Error("The default language needs a title");

  const created = await prisma.$transaction(async function appendItem(tx) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`editorial-items:${collectionId}`}, 0))`;

    const collection = await tx.editorialCollection.findUnique({
      where: { id: collectionId },
      select: { id: true },
    });
    if (collection === null) return false;

    const last = await tx.editorialItem.findFirst({
      where: { collectionId },
      orderBy: [{ position: "desc" }, { id: "desc" }],
      select: { position: true },
    });

    await tx.editorialItem.create({
      data: {
        collectionId,
        title: base.title,
        description: base.description ?? null,
        linkUrl: input.linkUrl ?? null,
        imageUrl: input.imageUrl ?? null,
        position: nextItemPosition(last === null ? [] : [last]),
        translations: { create: translationCreateRows(input.translations) },
      },
    });
    return true;
  });

  if (!created) return null;
  await touchCollection(collectionId);
  return getEditorialCollectionForAdmin(collectionId);
}

/**
 * Story 10.1 / Story 10.3: edit one idea with the same language rules as the
 * collection form. The `collectionId` in the filter makes an idea of another
 * collection indistinguishable from a missing one.
 */
export async function updateEditorialItem(
  collectionId: string,
  itemId: string,
  input: EditorialItemInput,
): Promise<EditorialCollectionAdminDetail | null> {
  const base = baseTranslation(input.translations);
  if (base === null) throw new Error("The default language needs a title");

  const updated = await prisma.$transaction(async function save(tx) {
    const { count } = await tx.editorialItem.updateMany({
      where: { id: itemId, collectionId },
      data: {
        title: base.title,
        description: base.description ?? null,
        linkUrl: input.linkUrl ?? null,
        imageUrl: input.imageUrl ?? null,
      },
    });
    if (count === 0) return false;

    await writeItemTranslations(tx, itemId, input.translations);
    return true;
  });
  if (!updated) return null;
  await touchCollection(collectionId);
  return getEditorialCollectionForAdmin(collectionId);
}

/** Story 10.1: remove one idea; a foreign id removes nothing. */
export async function deleteEditorialItem(
  collectionId: string,
  itemId: string,
): Promise<boolean> {
  const { count } = await prisma.editorialItem.deleteMany({
    where: { id: itemId, collectionId },
  });
  if (count === 0) return false;
  await touchCollection(collectionId);
  return true;
}

export type ReorderEditorialItemsResult =
  | { readonly ok: true; readonly data: EditorialCollectionAdminDetail }
  | { readonly ok: false; readonly reason: "not-found" }
  | { readonly ok: false; readonly reason: "order" };

/**
 * Story 10.1: the full new order of one collection's ideas, written as
 * `0..n-1`. The stored set has to match the request exactly (see
 * `orderedItemIds`); the row updates run in one transaction under the same
 * advisory lock as an append, so a concurrent add cannot interleave.
 */
export async function reorderEditorialItems(
  collectionId: string,
  itemIds: readonly string[],
): Promise<ReorderEditorialItemsResult> {
  const outcome = await prisma.$transaction(async function reorder(tx) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`editorial-items:${collectionId}`}, 0))`;

    const collection = await tx.editorialCollection.findUnique({
      where: { id: collectionId },
      select: { id: true },
    });
    if (collection === null) return { ok: false, reason: "not-found" } as const;

    const rows = await tx.editorialItem.findMany({
      where: { collectionId },
      orderBy: [{ position: "asc" }, { id: "asc" }],
      select: { id: true },
    });
    const order = orderedItemIds(
      rows.map(function toId(row) {
        return row.id;
      }),
      itemIds,
    );
    if (order === null) return { ok: false, reason: "order" } as const;

    for (const [position, id] of order.entries()) {
      await tx.editorialItem.updateMany({
        where: { id, collectionId },
        data: { position },
      });
    }
    return { ok: true } as const;
  });

  if (!outcome.ok) return outcome;
  await touchCollection(collectionId);
  const detail = await getEditorialCollectionForAdmin(collectionId);
  if (detail === null) return { ok: false, reason: "not-found" };
  return { ok: true, data: detail };
}

export type PublishEditorialCollectionResult =
  | { readonly ok: true; readonly data: EditorialCollectionAdminSummary }
  | { readonly ok: false; readonly reason: "not-found" }
  | { readonly ok: false; readonly reason: "empty" }
  | { readonly ok: false; readonly reason: "untranslated" };

/**
 * Story 10.1: publishing stamps `publishedAt = now()`; the app starts showing
 * the collection. An empty one is refused with `reason: "empty"` — the action
 * answers `COLLECTION_EMPTY` and the admin sees «Пустую подборку нельзя
 * опубликовать». AD-31 refuses a collection whose own text or one idea has no
 * main-language translation (`reason: "untranslated"`): the app would otherwise
 * show a blank card. The count, the translations and the stamp share the
 * transaction and the append lock, so an idea cannot disappear between the check
 * and the write.
 */
export async function publishEditorialCollection(
  id: string,
): Promise<PublishEditorialCollectionResult> {
  return prisma.$transaction(async function publish(tx) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`editorial-items:${id}`}, 0))`;

    const collection = await tx.editorialCollection.findUnique({
      where: { id },
      select: {
        id: true,
        translations: { select: translationLocaleSelect },
        items: { select: { translations: { select: translationLocaleSelect } } },
      },
    });
    if (collection === null) return { ok: false, reason: "not-found" } as const;

    if (!canPublishCollection(collection.items.length)) {
      return { ok: false, reason: "empty" } as const;
    }
    if (!isCollectionTranslated(collection)) {
      return { ok: false, reason: "untranslated" } as const;
    }

    const row = await tx.editorialCollection.update({
      where: { id },
      data: { publishedAt: new Date() },
      select: adminListSelect,
    });
    return { ok: true, data: toAdminSummary(row, row._count.items) } as const;
  });
}

/**
 * Story 10.1: unpublishing clears `publishedAt`; the app stops showing the
 * collection, the ideas stay as they are. A missing id answers `null`.
 */
export async function unpublishEditorialCollection(
  id: string,
): Promise<EditorialCollectionAdminSummary | null> {
  const { count } = await prisma.editorialCollection.updateMany({
    where: { id },
    data: { publishedAt: null },
  });
  if (count === 0) return null;

  const row = await prisma.editorialCollection.findUnique({
    where: { id },
    select: adminListSelect,
  });
  if (row === null) return null;
  return toAdminSummary(row, row._count.items);
}

/**
 * Story 10.1: the app's «Подборки» list — published collections only, newest
 * publication first. Drafts and a future stamp are filtered out in SQL, so they
 * never enter an answer (AD-22, S1-common). AD-31 hides a collection whose own
 * text or one idea has no main-language translation; the rows are read and the
 * shared predicate decides, so the rule is not duplicated in SQL.
 */
export async function listPublishedEditorialCollections(
  locale: string,
  now: Date = new Date(),
): Promise<EditorialCollectionSummary[]> {
  const rows = await prisma.editorialCollection.findMany({
    where: { publishedAt: { not: null, lte: now } },
    orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
    select: {
      id: true,
      title: true,
      description: true,
      coverImageUrl: true,
      publishedAt: true,
      updatedAt: true,
      translations: { select: translationTextSelect },
      items: { select: { translations: { select: translationLocaleSelect } } },
      _count: { select: { items: true } },
    },
  });
  return rows
    .filter(isCollectionTranslated)
    .map(function toSummary(row) {
      return toCollectionSummary(row, row._count.items, locale);
    });
}

/**
 * Story 10.1: one published collection with its ideas in order. A draft, an
 * unknown id, a future publication and an untranslated one are the same `null`,
 * so the app's route answers `not_found` without telling the difference (AD-12).
 */
export async function getPublishedEditorialCollection(
  id: string,
  locale: string,
  now: Date = new Date(),
): Promise<EditorialCollectionDetail | null> {
  const row = await prisma.editorialCollection.findFirst({
    where: { id, publishedAt: { not: null, lte: now } },
    select: {
      id: true,
      title: true,
      description: true,
      coverImageUrl: true,
      publishedAt: true,
      updatedAt: true,
      translations: { select: translationTextSelect },
      items: {
        orderBy: [{ position: "asc" }, { id: "asc" }],
        select: itemSelect,
      },
    },
  });
  if (row === null) return null;
  return visibleCollectionDetail(row, now, locale);
}

/**
 * Story 3.6 (D-75): one idea of one collection as its own page. The read is
 * narrowed by `collectionId`, so an idea of another collection is the same
 * `null` as a missing one; the collection's publication stamp and its
 * main-language text come along, and the domain gate decides on them, so an
 * unpublished or untranslated idea cannot slip through a different query later.
 */
export async function getPublishedEditorialItem(
  collectionId: string,
  itemId: string,
  locale: string,
  now: Date = new Date(),
): Promise<EditorialItemDetail | null> {
  const row = await prisma.editorialItem.findFirst({
    where: { id: itemId, collectionId },
    select: {
      ...itemSelect,
      collection: {
        select: {
          publishedAt: true,
          translations: { select: translationLocaleSelect },
          items: { select: { translations: { select: translationLocaleSelect } } },
        },
      },
    },
  });
  if (row === null) return null;

  const item: EditorialItemWithPublication = {
    ...row,
    collectionId,
    publishedAt: row.collection.publishedAt,
    collectionTranslated: isCollectionTranslated(row.collection),
  };
  return visibleItemDetail(item, now, locale);
}
