-- CLE-157 (Story 10.3/10.4, AD-22, AD-27, AD-31, D-82, D-83): multilingual
-- editorial content and tag captions.
--
-- Expand-only. Three translation tables are added, the current texts are
-- copied into them as the default locale (`ru`), and the JSON `Tag.labels`
-- object is expanded into one `TagTranslation` row per key. The old columns
-- (`EditorialCollection.title`/`description`, `EditorialItem.title`/
-- `description`, `Tag.labels`) stay untouched until a later contract
-- migration, after the read path and the admin forms use the translations.
--
-- The same migration adds `CustomTagDecision.DELETED` (Story 10.4, D-83): a
-- text the ADMIN removed from every wish. The existing shape CHECK is replaced
-- so a DELETED decision has no catalog tag; the old rows still satisfy it.

-- AlterEnum
-- PostgreSQL 12+ allows adding an enum value inside the migration transaction.
-- The new value is not written by this migration: the CHECK below is written as
-- "not APPROVED" on purpose, because PostgreSQL forbids using a freshly added
-- enum value in the same transaction ("unsafe use of new value", 55P04).
ALTER TYPE "CustomTagDecision" ADD VALUE 'DELETED';

-- CreateTable
CREATE TABLE "EditorialCollectionTranslation" (
    "collectionId" TEXT NOT NULL,
    "locale" VARCHAR(16) NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "description" TEXT,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "EditorialCollectionTranslation_pkey" PRIMARY KEY ("collectionId","locale")
);

-- CreateTable
CREATE TABLE "EditorialItemTranslation" (
    "itemId" TEXT NOT NULL,
    "locale" VARCHAR(16) NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "description" TEXT,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "EditorialItemTranslation_pkey" PRIMARY KEY ("itemId","locale")
);

-- CreateTable
CREATE TABLE "TagTranslation" (
    "tagId" TEXT NOT NULL,
    "locale" VARCHAR(16) NOT NULL,
    "label" TEXT NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "TagTranslation_pkey" PRIMARY KEY ("tagId","locale")
);

-- AddForeignKey
-- Translations belong to their entity: deleting a collection, an idea or a
-- catalog tag removes its rows without a separate cleanup.
ALTER TABLE "EditorialCollectionTranslation" ADD CONSTRAINT "EditorialCollectionTranslation_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "EditorialCollection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EditorialItemTranslation" ADD CONSTRAINT "EditorialItemTranslation_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "EditorialItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TagTranslation" ADD CONSTRAINT "TagTranslation_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- A locale is a lowercase language subtag from `SUPPORTED_LOCALES`, with no
-- surrounding spaces; case-insensitive duplicates would otherwise slip in.
ALTER TABLE "EditorialCollectionTranslation" ADD CONSTRAINT "EditorialCollectionTranslation_locale_check" CHECK (
    "locale" <> ''
    AND "locale" = btrim("locale")
    AND "locale" = lower("locale")
);

ALTER TABLE "EditorialItemTranslation" ADD CONSTRAINT "EditorialItemTranslation_locale_check" CHECK (
    "locale" <> ''
    AND "locale" = btrim("locale")
    AND "locale" = lower("locale")
);

ALTER TABLE "TagTranslation" ADD CONSTRAINT "TagTranslation_locale_check" CHECK (
    "locale" <> ''
    AND "locale" = btrim("locale")
    AND "locale" = lower("locale")
);

-- A translated title is never blank and keeps the collection/idea cap; the
-- same rule as the source columns.
ALTER TABLE "EditorialCollectionTranslation" ADD CONSTRAINT "EditorialCollectionTranslation_title_check" CHECK (
    char_length(btrim("title")) BETWEEN 1 AND 120
);

ALTER TABLE "EditorialItemTranslation" ADD CONSTRAINT "EditorialItemTranslation_title_check" CHECK (
    char_length(btrim("title")) BETWEEN 1 AND 120
);

-- A caption is never blank. No upper cap on purpose: captions written before
-- D-66 may be longer than the 20 characters allowed for new rows, and the
-- expand migration must copy them as they are.
ALTER TABLE "TagTranslation" ADD CONSTRAINT "TagTranslation_label_check" CHECK (
    btrim("label") <> ''
);

-- Backfill: every existing collection and idea gets the default locale from
-- its current columns. `updatedAt` is copied from the entity so a fresh
-- translation is not immediately marked as outdated.
INSERT INTO "EditorialCollectionTranslation" ("collectionId", "locale", "title", "description", "updatedAt")
SELECT "id", 'ru', "title", "description", "updatedAt"
FROM "EditorialCollection";

INSERT INTO "EditorialItemTranslation" ("itemId", "locale", "title", "description", "updatedAt")
SELECT "id", 'ru', "title", "description", "updatedAt"
FROM "EditorialItem";

-- Backfill: expand `Tag.labels` into rows. Every key is kept, not only the
-- currently supported locales: captions for a language added later must not be
-- lost. Keys are normalized to lowercase; a duplicate after normalization keeps
-- the first row. Only non-blank string captions are copied: jsonb_each keeps the JSON type,
-- so numbers/objects/null are skipped; jsonb_each_text would have made every
-- value text and jsonb_typeof would then fail on a normal caption.
INSERT INTO "TagTranslation" ("tagId", "locale", "label", "updatedAt")
SELECT "tag"."id", lower(btrim("label"."key")), btrim("label"."value" #>> '{}'), "tag"."updatedAt"
FROM "Tag" AS "tag"
CROSS JOIN LATERAL jsonb_each("tag"."labels") AS "label"("key", "value")
WHERE jsonb_typeof("label"."value") = 'string'
  AND btrim("label"."key") <> ''
  AND btrim("label"."value" #>> '{}') <> ''
ON CONFLICT ("tagId", "locale") DO NOTHING;

-- Story 10.4/D-83: a DELETED text has no catalog tag, like a rejection. The
-- constraint is rewritten without naming the new enum value (see the note near
-- ALTER TYPE above); any decision other than APPROVED must have `tagId` null.
ALTER TABLE "CustomTagModeration" DROP CONSTRAINT "CustomTagModeration_shape_check";

ALTER TABLE "CustomTagModeration" ADD CONSTRAINT "CustomTagModeration_shape_check" CHECK (
    btrim("normalizedText") <> ''
    AND (
        ("decision" = 'APPROVED' AND "tagId" IS NOT NULL)
        OR ("decision" <> 'APPROVED' AND "tagId" IS NULL)
    )
);
