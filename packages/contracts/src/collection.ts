// Editorial collections of gift ideas (CLE-143, Story 10.1, AD-22, FR-49,
// D-32). The editor fills them by hand in `/admin`; the app shows only the
// published ones. Rules only: no React, Prisma or env.
//
// The field caps are the wish caps (Story 2.2): `title` is 120 code points, a
// description 2000 and a link 2048, and a link/image is an `http(s)` URL. They
// come from `gift.ts` so a collection cannot drift from a wish.
import { z } from "zod";
import { CURRENCIES } from "./enums";
import {
  GIFT_DESCRIPTION_MAX,
  GIFT_LINK_URL_MAX,
  GIFT_TITLE_MAX,
  giftDescriptionSchema,
  giftLinkUrlSchema,
} from "./gift";
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from "./i18n/locale";

/**
 * Story 10.1: a cover and an idea image are URLs only — the admin panel uploads
 * no files. The rule is the wish-link rule: trimmed, at most
 * {@link GIFT_LINK_URL_MAX} characters and an `http(s)` URL; an empty form input
 * means "no image".
 */
const imageUrlSchema = giftLinkUrlSchema;

/**
 * AD-31 (Story 10.3, CLE-157): how one language of an editorial text stands in
 * the admin panel. `missing` — no row for a language of `SUPPORTED_LOCALES`;
 * `outdated` — the text exists, but the main-language row was written later;
 * `translated` — a row exists and is not older than the main-language one.
 */
export const TRANSLATION_STATES = ["translated", "missing", "outdated"] as const;

export type TranslationState = (typeof TRANSLATION_STATES)[number];

export const translationStatusSchema = z.strictObject({
  locale: z.string().min(1),
  state: z.enum(TRANSLATION_STATES),
});

export type TranslationStatus = z.infer<typeof translationStatusSchema>;

/**
 * One language of an editorial text as the admin form reads it (AD-31). The
 * form shows one language at a time and saves all of them; `updatedAt` is what
 * the status marks compare, so a form does not have to guess.
 */
export const editorialTranslationSchema = z.strictObject({
  locale: z.string().min(1),
  title: z.string(),
  description: z.string().nullable(),
  /** ISO instant of the last write of this language only. */
  updatedAt: z.string(),
});

export type EditorialTranslation = z.infer<typeof editorialTranslationSchema>;

/**
 * One language of an editorial text as the admin form sends it. The language
 * list is the app's own `SUPPORTED_LOCALES`; a title is required only for
 * `DEFAULT_LOCALE`, so a translator may leave other languages for later. An
 * empty title means "no translation for this language" and removes the row.
 */
export const editorialTranslationInputSchema = z.strictObject({
  locale: z.enum(SUPPORTED_LOCALES),
  title: z.string().trim().max(GIFT_TITLE_MAX),
  description: giftDescriptionSchema,
});

export type EditorialTranslationInput = z.infer<typeof editorialTranslationInputSchema>;

/**
 * AD-31: the whole set of languages one save writes. The default language is
 * mandatory — otherwise the collection could never be published (the server
 * checks the same rule again in `publishEditorialCollection`). Duplicate locales
 * are a client bug, not a "last one wins".
 */
export const editorialTranslationsInputSchema = z
  .array(editorialTranslationInputSchema)
  .superRefine(function hasUniqueLocales(translations, context) {
    const locales = new Set(
      translations.map(function localeOf(translation) {
        return translation.locale;
      }),
    );
    if (locales.size !== translations.length) {
      context.addIssue({
        code: "custom",
        path: [],
        message: "A language appears twice in one save",
      });
    }
  })
  .superRefine(function hasBaseTranslation(translations, context) {
    const base = translations.find(function isBase(translation) {
      return translation.locale === DEFAULT_LOCALE;
    });
    if (base === undefined || base.title.trim() === "") {
      context.addIssue({
        code: "custom",
        path: [],
        message: "The default language needs a title",
      });
    }
  });

/**
 * Create/edit body of a collection in `/admin` (Story 10.1, Story 10.3). The
 * cover URL is optional and an empty string arrives as "no value"; the text
 * comes per language. Strict on purpose: `publishedAt` is never set by a
 * client — publishing is its own action.
 */
export const editorialCollectionInputSchema = z.strictObject({
  coverImageUrl: imageUrlSchema,
  translations: editorialTranslationsInputSchema,
});

export type EditorialCollectionInput = z.infer<typeof editorialCollectionInputSchema>;

/**
 * Create/edit body of one idea inside a collection (Story 10.1, Story 10.3).
 * Same caps as a wish; the link and the image are optional URLs; the title and
 * the description come per language. The order is not here: it is set by
 * {@link editorialItemOrderSchema} and by the append position of a new idea.
 *
 * Q-14: there is no blogger field. The admin form warns that blogger links must
 * not be published until the legal checklist is closed.
 */
export const editorialItemInputSchema = z.strictObject({
  linkUrl: giftLinkUrlSchema,
  imageUrl: imageUrlSchema,
  translations: editorialTranslationsInputSchema,
});

export type EditorialItemInput = z.infer<typeof editorialItemInputSchema>;

/**
 * Reorder body of one collection (Story 10.1): the full list of idea ids in
 * their new order. The server refuses a list that is not exactly the stored set
 * — a missing id would silently drop an idea from the order and an unknown one
 * would move somebody else's row.
 */
export const editorialItemOrderSchema = z
  .strictObject({
    itemIds: z.array(z.string().trim().min(1)).min(1),
  })
  .superRefine(function hasNoDuplicateItems(value, context) {
    if (new Set(value.itemIds).size !== value.itemIds.length) {
      context.addIssue({
        code: "custom",
        path: ["itemIds"],
        message: "An idea appears twice in the order",
      });
    }
  });

export type EditorialItemOrder = z.infer<typeof editorialItemOrderSchema>;

/**
 * One idea as the app gets it (Story 10.1): only the fields the screen shows.
 * `position` stays in the admin answer: the app receives the ideas already in
 * their order. No timestamps and no author, like every AD-12 answer.
 */
export const editorialItemSchema = z.strictObject({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  linkUrl: z.string().nullable(),
  imageUrl: z.string().nullable(),
});

export type EditorialItem = z.infer<typeof editorialItemSchema>;

/**
 * The page of one idea (Story 3.6, D-75, FR-62): the closed set a viewer sees on
 * `/collections/:id/items/:itemId` and the one source a new wish is prefilled
 * from (`/gifts/new?from=collection-item:<id>&collectionId=<id подборки>`).
 *
 * `collectionId` is the way back to the collection; the rest is the catalogue
 * content itself. `priceAmount`, `priceCurrency` and `tags` are present although
 * an editorial idea stores none of them yet: the prefill reads one shape for an
 * idea and for a wish, so the empty values arrive as `null` and `[]` instead of
 * a client-side branch that has to guess the source. Strict on purpose — the
 * cover, the draft state and the other ideas of the collection never ride along.
 */
export const editorialItemDetailSchema = z.strictObject({
  id: z.string(),
  collectionId: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  linkUrl: z.string().nullable(),
  imageUrl: z.string().nullable(),
  /** Integer minor units (AD-25), like the wish price; `null` on an idea today. */
  priceAmount: z.number().int().nullable(),
  priceCurrency: z.enum(CURRENCIES).nullable(),
  tags: z.array(
    z.strictObject({
      catalogId: z.string().nullable(),
      label: z.string(),
    }),
  ),
});

export type EditorialItemDetail = z.infer<typeof editorialItemDetailSchema>;

/**
 * One card of the app's «Подборки» screen (Story 10.1): the cover, the title
 * and the number of ideas. `publishedAt` and the draft state are not here — the
 * app reads published collections only.
 */
export const editorialCollectionSummarySchema = z.strictObject({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  coverImageUrl: z.string().nullable(),
  itemCount: z.number().int().nonnegative(),
});

export type EditorialCollectionSummary = z.infer<typeof editorialCollectionSummarySchema>;

/**
 * The app's «Подборки» answer (Story 10.1): the published cards only. The list is
 * a named key, like the wishlist gifts and the tag catalog, so an empty answer is
 * still a closed object the client can check.
 */
export const editorialCollectionListSchema = z.strictObject({
  collections: z.array(editorialCollectionSummarySchema),
});

export type EditorialCollectionList = z.infer<typeof editorialCollectionListSchema>;

/** The app's one collection screen: the card fields plus its ideas in order. */
export const editorialCollectionDetailSchema = z.strictObject({
  ...editorialCollectionSummarySchema.shape,
  items: z.array(editorialItemSchema),
});

export type EditorialCollectionDetail = z.infer<typeof editorialCollectionDetailSchema>;

/**
 * One row of the `/admin` table (Story 10.1, Story 10.3): the same counts as
 * the app plus the publication state, the moment the collection last changed
 * and the fill state of every language the app supports. Both instants are ISO
 * (`updatedAt` is always present); the page formats them with `formatDate()`.
 */
export const editorialCollectionAdminSummarySchema = z.strictObject({
  ...editorialCollectionSummarySchema.shape,
  publishedAt: z.string().nullable(),
  updatedAt: z.string(),
  /** One entry per `SUPPORTED_LOCALES`, in the declared order. */
  translationStates: z.array(translationStatusSchema),
});

export type EditorialCollectionAdminSummary = z.infer<typeof editorialCollectionAdminSummarySchema>;

/**
 * One idea in the admin panel: the app fields plus `position`, so the editor can
 * order the list and the form can show the current place, and the per-language
 * text the form edits (AD-31).
 */
export const editorialItemAdminSchema = z.strictObject({
  ...editorialItemSchema.shape,
  position: z.number().int().nonnegative(),
  translations: z.array(editorialTranslationSchema),
  translationStates: z.array(translationStatusSchema),
});

export type EditorialItemAdmin = z.infer<typeof editorialItemAdminSchema>;

/** One collection in the admin panel: the table row, its text per language and its ideas. */
export const editorialCollectionAdminDetailSchema = z.strictObject({
  ...editorialCollectionAdminSummarySchema.shape,
  translations: z.array(editorialTranslationSchema),
  items: z.array(editorialItemAdminSchema),
});

export type EditorialCollectionAdminDetail = z.infer<
  typeof editorialCollectionAdminDetailSchema
>;

/**
 * The re-exported caps, so an admin form can show a counter without importing
 * the wish module. Values are the wish values on purpose (Story 10.1).
 */
export const EDITORIAL_TITLE_MAX = GIFT_TITLE_MAX;
export const EDITORIAL_DESCRIPTION_MAX = GIFT_DESCRIPTION_MAX;
export const EDITORIAL_LINK_URL_MAX = GIFT_LINK_URL_MAX;
