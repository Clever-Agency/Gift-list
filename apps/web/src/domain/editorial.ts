// AD-22 (Story 10.1, FR-49, D-32) — editorial collections. Rules only: no
// Prisma, no React/Next.js here (AD-1). The store reads and writes rows; this
// module decides what a published collection is, how a new idea joins the end
// of the order and that a reorder keeps exactly the stored set.
import {
  DEFAULT_LOCALE,
  type EditorialCollectionAdminDetail,
  type EditorialCollectionAdminSummary,
  type EditorialCollectionDetail,
  type EditorialCollectionSummary,
  type EditorialItem,
  type EditorialItemAdmin,
  type EditorialItemDetail,
} from "@gift-list/contracts";
import { hasBaseTranslation, pickLocalized, type LocalizedRow } from "./translations";

/**
 * AD-31 (CLE-157): one language of a title and a description. The admin forms
 * write these rows; the legacy `title`/`description` columns stay only until the
 * contract migration, so a row that has no translation yet still carries its
 * stored text.
 */
export type TranslationTextRow = {
  readonly locale: string;
  readonly title: string;
  readonly description: string | null;
};

/** One stored idea, with the manual order key the app never receives. */
export type EditorialItemStored = {
  readonly id: string;
  /** Legacy column until the contract migration; read only as a last resort. */
  readonly title: string;
  readonly description: string | null;
  readonly linkUrl: string | null;
  readonly imageUrl: string | null;
  readonly position: number;
  readonly translations: readonly TranslationTextRow[];
};

/** One stored collection with its ideas in their stored order. */
export type EditorialCollectionStored = {
  readonly id: string;
  /** Legacy column until the contract migration; read only as a last resort. */
  readonly title: string;
  readonly description: string | null;
  readonly coverImageUrl: string | null;
  readonly publishedAt: Date | null;
  readonly updatedAt: Date;
  readonly translations: readonly TranslationTextRow[];
  readonly items: readonly EditorialItemStored[];
};

/** The collection columns without ideas; the list reads its count separately. */
export type EditorialCollectionRow = Omit<EditorialCollectionStored, "items">;

/**
 * One stored idea together with the publication stamp of the collection it
 * belongs to (Story 3.6): the idea page decides on the collection, because an
 * idea has no publication state of its own.
 */
export type EditorialItemWithPublication = EditorialItemStored & {
  readonly collectionId: string;
  readonly publishedAt: Date | null;
  /** AD-31: the collection itself and every idea have their main-language text. */
  readonly collectionTranslated: boolean;
};

/**
 * AD-31: a collection is published only when its own text and the text of every
 * idea exist in the default locale. Ideas of one collection are a handful, so
 * the store may read the rows and let this rule decide; the same predicate guards
 * the publish action, so a read cannot show what a write refused.
 */
export function isCollectionTranslated(collection: {
  readonly translations: readonly LocalizedRow[];
  readonly items: readonly { readonly translations: readonly LocalizedRow[] }[];
}): boolean {
  if (!hasBaseTranslation(collection.translations)) return false;
  return collection.items.every(function ideaTranslated(item) {
    return hasBaseTranslation(item.translations);
  });
}

/**
 * AD-31: the text the request shows — the translation chain, then the legacy
 * column. The legacy step keeps a row written before the admin forms learned to
 * store translations readable; it never counts as a base translation for
 * publication (see {@link isCollectionTranslated}).
 */
function resolveText(
  row: { readonly title: string; readonly description: string | null },
  translations: readonly TranslationTextRow[],
  locale: string,
): { readonly title: string; readonly description: string | null } {
  const translation = pickLocalized(translations, locale);
  if (translation === null) return { title: row.title, description: row.description };
  return { title: translation.title, description: translation.description };
}

/**
 * Story 10.1: a collection is visible to users only after an editor published
 * it. `publishedAt = null` is a draft; a future timestamp is not published
 * either, so the read and this rule agree without trusting the query alone.
 */
export function isCollectionPublished(
  publishedAt: Date | null,
  now: Date = new Date(),
): boolean {
  return publishedAt !== null && publishedAt.getTime() <= now.getTime();
}

/**
 * Story 10.1: an empty collection cannot be published — users would open a
 * blank screen. The server refuses with `COLLECTION_EMPTY`, even though the
 * admin switch looks available.
 */
export function canPublishCollection(itemCount: number): boolean {
  return itemCount > 0;
}

/**
 * The position of a new idea: after the last stored one. Positions are only
 * compared, never used as array indexes, so gaps left by a deleted idea are
 * harmless. An empty collection starts at 0.
 */
export function nextItemPosition(items: readonly { readonly position: number }[]): number {
  let next = 0;
  for (const item of items) {
    if (item.position >= next) next = item.position + 1;
  }
  return next;
}

/**
 * Story 10.1: a reorder carries the full list of idea ids in the new order. It
 * is accepted only when it is exactly the stored set: a missing id would drop
 * an idea from the order and an unknown id could point at another collection's
 * row. The order of the result is the requested order.
 */
export function orderedItemIds(
  storedIds: readonly string[],
  requestedIds: readonly string[],
): string[] | null {
  if (storedIds.length !== requestedIds.length) return null;

  const stored = new Set(storedIds);
  if (stored.size !== storedIds.length) return null;

  const seen = new Set<string>();
  for (const id of requestedIds) {
    if (!stored.has(id) || seen.has(id)) return null;
    seen.add(id);
  }
  return [...requestedIds];
}

/** One idea as the app shows it: the localized text, no `position`, no timestamps. */
export function toEditorialItem(item: EditorialItemStored, locale: string): EditorialItem {
  const text = resolveText(item, item.translations, locale);
  return {
    id: item.id,
    title: text.title,
    description: text.description,
    linkUrl: item.linkUrl,
    imageUrl: item.imageUrl,
  };
}

/** The app's collection card. */
export function toCollectionSummary(
  collection: EditorialCollectionRow,
  itemCount: number,
  locale: string,
): EditorialCollectionSummary {
  const text = resolveText(collection, collection.translations, locale);
  return {
    id: collection.id,
    title: text.title,
    description: text.description,
    coverImageUrl: collection.coverImageUrl,
    itemCount,
  };
}

/** The app's one collection screen: the card fields and the ideas in order. */
export function toCollectionDetail(
  collection: EditorialCollectionStored,
  locale: string,
): EditorialCollectionDetail {
  return {
    ...toCollectionSummary(collection, collection.items.length, locale),
    items: collection.items.map(function toItem(item) {
      return toEditorialItem(item, locale);
    }),
  };
}

/**
 * AD-31: the published collection the app may show, or `null` for a draft and
 * for a collection whose own text or one idea has no main-language translation.
 * The store already filters the read; this second gate keeps the rule in the
 * domain, so a collection cannot leak through a different query later.
 */
export function visibleCollectionDetail(
  collection: EditorialCollectionStored,
  now: Date = new Date(),
  locale: string = DEFAULT_LOCALE,
): EditorialCollectionDetail | null {
  if (!isCollectionPublished(collection.publishedAt, now)) return null;
  if (!isCollectionTranslated(collection)) return null;
  return toCollectionDetail(collection, locale);
}

/**
 * One idea of a collection as its own page (Story 3.6, D-75). An idea has no
 * publication state: it is visible exactly while its collection is, and AD-31
 * requires the main-language text of the collection and of the idea. A draft, a
 * future stamp, an untranslated row and a missing row are the same `null`, so the
 * route answers one `NOT_FOUND` and the app cannot tell them apart.
 */
export function visibleItemDetail(
  item: EditorialItemWithPublication,
  now: Date = new Date(),
  locale: string = DEFAULT_LOCALE,
): EditorialItemDetail | null {
  if (!isCollectionPublished(item.publishedAt, now)) return null;
  if (!item.collectionTranslated || !hasBaseTranslation(item.translations)) {
    return null;
  }

  return {
    ...toEditorialItem(item, locale),
    collectionId: item.collectionId,
    // An editorial idea stores no price and no tags yet. They stay in the answer
    // (D-75) so the new-wish form reads one source shape for an idea and a wish.
    priceAmount: null,
    priceCurrency: null,
    tags: [],
  };
}

/**
 * One row of the `/admin` table; `publishedAt` is an ISO instant or `null`. The
 * admin panel is Russian-only (AD-31), so it reads the default locale.
 */
export function toAdminSummary(
  collection: EditorialCollectionRow,
  itemCount: number,
): EditorialCollectionAdminSummary {
  return {
    ...toCollectionSummary(collection, itemCount, DEFAULT_LOCALE),
    publishedAt: collection.publishedAt === null ? null : collection.publishedAt.toISOString(),
    updatedAt: collection.updatedAt.toISOString(),
  };
}

/** One collection in `/admin`: the table row plus its ideas in order. */
export function toAdminDetail(
  collection: EditorialCollectionStored,
): EditorialCollectionAdminDetail {
  return {
    ...toAdminSummary(collection, collection.items.length),
    items: collection.items.map(toAdminItem),
  };
}

/** One idea in `/admin`: the app fields plus the stored position. */
export function toAdminItem(item: EditorialItemStored): EditorialItemAdmin {
  return {
    ...toEditorialItem(item, DEFAULT_LOCALE),
    position: item.position,
  };
}
