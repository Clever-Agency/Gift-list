import { readFileSync } from "node:fs";
import { DEFAULT_LOCALE } from "@gift-list/contracts";
import { describe, expect, it } from "vitest";

const MIGRATION_NAME = "20261129120000_content_translations";
const PREVIOUS_MIGRATION = "20261128020000_custom_tag_moderation";

function readMigration(): string {
  return (
    readFileSync(new URL(`./migrations/${MIGRATION_NAME}/migration.sql`, import.meta.url), "utf8")
      // A Windows checkout gives the file CRLF; the SQL assertions below write the
      // lines with `\n`, so the comparison must not depend on the checkout.
      .replace(/\r\n/g, "\n")
  );
}

/**
 * CLE-157 (Story 10.3/10.4, AD-22, AD-27, AD-31): the deploy migration of the
 * translation tables, the expand backfill and the DELETED decision. Prisma
 * models neither the CHECK constraints nor the backfill, and no disposable
 * database runs locally, so these assertions keep the file honest until CI
 * applies it to a temporary PostgreSQL; the PostgreSQL suite in
 * `disposable-pg/content-translations.pgtest.ts` proves the data movement.
 */
describe("content translations migration (Story 10.3/10.4, AD-27)", () => {
  const sql = readMigration();

  it("runs after the custom tag moderation migration it builds on", () => {
    // Prisma applies migrations in lexicographic order.
    expect(MIGRATION_NAME > PREVIOUS_MIGRATION).toBe(true);
  });

  it("creates one translation table per entity, keyed by entity and locale", () => {
    expect(sql).toContain('CREATE TABLE "EditorialCollectionTranslation"');
    expect(sql).toContain('CONSTRAINT "EditorialCollectionTranslation_pkey" PRIMARY KEY ("collectionId","locale")');
    expect(sql).toContain('"title" VARCHAR(120) NOT NULL');
    expect(sql).toContain('"description" TEXT');
    expect(sql).toContain('"updatedAt" TIMESTAMPTZ(3) NOT NULL');

    expect(sql).toContain('CREATE TABLE "EditorialItemTranslation"');
    expect(sql).toContain('CONSTRAINT "EditorialItemTranslation_pkey" PRIMARY KEY ("itemId","locale")');

    expect(sql).toContain('CREATE TABLE "TagTranslation"');
    expect(sql).toContain('CONSTRAINT "TagTranslation_pkey" PRIMARY KEY ("tagId","locale")');
    expect(sql).toContain('"label" TEXT NOT NULL');
  });

  it("removes translations together with their entity", () => {
    expect(sql).toContain(
      'CONSTRAINT "EditorialCollectionTranslation_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "EditorialCollection"("id") ON DELETE CASCADE ON UPDATE CASCADE',
    );
    expect(sql).toContain(
      'CONSTRAINT "EditorialItemTranslation_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "EditorialItem"("id") ON DELETE CASCADE ON UPDATE CASCADE',
    );
    expect(sql).toContain(
      'CONSTRAINT "TagTranslation_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag"("id") ON DELETE CASCADE ON UPDATE CASCADE',
    );
  });

  it("keeps locales canonical and translated titles non-blank", () => {
    expect(sql.match(/ADD CONSTRAINT "\w+_locale_check"/g)).toHaveLength(3);
    expect(sql.match(/"locale" = lower\("locale"\)/g)).toHaveLength(3);
    expect(sql).toContain('CONSTRAINT "EditorialCollectionTranslation_title_check"');
    expect(sql).toContain('CONSTRAINT "EditorialItemTranslation_title_check"');
    expect(sql.match(/char_length\(btrim\("title"\)\) BETWEEN 1 AND 120/g)).toHaveLength(2);
    // A legacy caption may be longer than the 20 characters allowed for new
    // rows, so the database checks only for a blank caption.
    expect(sql).toContain('CONSTRAINT "TagTranslation_label_check"');
    expect(sql).toContain('btrim("label") <> \'\'');
  });

  it("copies the current texts into the default locale without changing them", () => {
    expect(sql).toContain(
      `SELECT "id", '${DEFAULT_LOCALE}', "title", "description", "updatedAt"\nFROM "EditorialCollection"`,
    );
    expect(sql).toContain(
      `SELECT "id", '${DEFAULT_LOCALE}', "title", "description", "updatedAt"\nFROM "EditorialItem"`,
    );
    // The old columns are still the source; the copy keeps the entity stamp so
    // a fresh translation is not immediately marked as outdated.
    expect(sql).not.toMatch(/\bUPDATE\s+"(EditorialCollection|EditorialItem|Tag)"/i);
  });

  it("expands the tag labels JSON into one row per language", () => {
    expect(sql).toContain('CROSS JOIN LATERAL jsonb_each("tag"."labels")');
    expect(sql).not.toContain('CROSS JOIN LATERAL jsonb_each_text');
    expect(sql).toContain('lower(btrim("label"."key"))');
    expect(sql).toContain('ON CONFLICT ("tagId", "locale") DO NOTHING');
    expect(sql).toContain('jsonb_typeof("label"."value") = \'string\'');
    expect(sql).toContain('btrim("label"."key") <> \'\'');
    expect(sql).toContain('btrim("label"."value" #>> \'{}\') <> \'\'');
  });

  it("adds DELETED and lets a non-approved decision live without a tag", () => {
    expect(sql).toContain('ALTER TYPE "CustomTagDecision" ADD VALUE \'DELETED\'');
    expect(sql).toContain('DROP CONSTRAINT "CustomTagModeration_shape_check"');
    expect(sql).toContain('("decision" = \'APPROVED\' AND "tagId" IS NOT NULL)');
    expect(sql).toContain('("decision" <> \'APPROVED\' AND "tagId" IS NULL)');
    // PostgreSQL forbids using a freshly added enum value in the same
    // transaction, so the rewritten CHECK must not spell DELETED.
    const shapeCheck = sql.slice(
      sql.indexOf('ADD CONSTRAINT "CustomTagModeration_shape_check"'),
    );
    expect(shapeCheck).not.toContain("DELETED");
  });

  it("is expand-only: no table, column or type is removed and no row is deleted", () => {
    expect(sql).not.toMatch(/\bDROP\s+(TABLE|COLUMN|TYPE|INDEX)\b/i);
    expect(sql).not.toMatch(/\bDELETE\s+FROM\b/i);
    expect(sql).not.toMatch(/\bTRUNCATE\b/i);
    // The only dropped constraint is the one this migration replaces.
    expect(sql.match(/\bDROP\s+CONSTRAINT\b/gi)).toHaveLength(1);
    expect(sql).not.toMatch(/ALTER TABLE "(EditorialCollection|EditorialItem|Tag)" DROP\b/i);
  });
});
