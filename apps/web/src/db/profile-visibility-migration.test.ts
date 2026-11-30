import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const MIGRATION_NAME = "20261129180000_profile_visibility";
const PREVIOUS_MIGRATION = "20261128020000_custom_tag_moderation";
/** The parallel translations line takes this timestamp; ours must sort after it. */
const PARALLEL_MIGRATION = "20261129120000_content_translations";

function readMigration(): string {
  return readFileSync(
    new URL(`./migrations/${MIGRATION_NAME}/migration.sql`, import.meta.url),
    "utf8",
  );
}

/**
 * CLE-154 (Story 7.7, D-73, D-74, AD-7, AD-29): the deploy migration of the
 * optional birth year and the three profile visibility levels. Prisma models
 * neither the CHECK constraint nor the one-time backfill of the old switch, and
 * no disposable database runs here, so these assertions keep the file honest
 * until CI applies it to a temporary PostgreSQL. The real backfill is proven by
 * `disposable-pg/profile-visibility.pgtest.ts`.
 */
describe("profile visibility migration (Story 7.7, AD-7, AD-29)", () => {
  const sql = readMigration();

  it("runs after the migrations it builds on, including the parallel line", () => {
    // Prisma applies migrations in lexicographic order.
    expect(MIGRATION_NAME > PREVIOUS_MIGRATION).toBe(true);
    expect(MIGRATION_NAME > PARALLEL_MIGRATION).toBe(true);
  });

  it("creates the closed three-level enum", () => {
    expect(sql).toContain('CREATE TYPE "ProfileVisibility" AS ENUM (\'NOBODY\', \'FRIENDS\', \'EVERYONE\')');
  });

  it("adds the optional year and the visibility column with the FRIENDS default", () => {
    expect(sql).toContain('ADD COLUMN "birthYear" INTEGER');
    expect(sql).toContain(
      'ADD COLUMN "profileVisibility" "ProfileVisibility" NOT NULL DEFAULT \'FRIENDS\'',
    );
    // The transitional boolean is neither dropped nor renamed here.
    expect(sql).not.toMatch(/\bDROP\s+COLUMN\b/i);
  });

  it("backfills only the switched-off accounts: false becomes NOBODY, true stays FRIENDS", () => {
    // The added column already defaults to FRIENDS, so a row with the switch on
    // needs no write and keeps its xmin. Only the switched-off rows are updated.
    expect(sql).toMatch(
      /UPDATE "User"\s+SET "profileVisibility" = 'NOBODY'::"ProfileVisibility"\s+WHERE "profileVisibleToFriends" = false/,
    );
    expect(sql).not.toContain("CASE");
  });

  it("refuses a year before 1900 and a year after the current one", () => {
    expect(sql).toContain('CONSTRAINT "User_birth_year_range_check"');
    expect(sql).toContain('"birthYear" IS NULL');
    expect(sql).toContain('"birthYear" BETWEEN 1900 AND EXTRACT(YEAR FROM CURRENT_DATE)::int');
  });

  it("never drops anything and writes only the profile columns of User", () => {
    expect(sql).not.toMatch(/\bDROP\s+(TABLE|INDEX|CONSTRAINT|TYPE|COLUMN)\b/i);
    expect(sql).not.toMatch(/\bALTER TABLE "(Gift|List|Friendship|Block|UserDate|Tag|ReminderLog)"/);
    expect(sql).not.toMatch(/\bDELETE FROM\b/i);
    expect(sql.match(/(^|;)\s*UPDATE\b/gim)).toHaveLength(1);
    expect(sql).not.toMatch(/(^|;)\s*UPDATE "(?!User")/i);
  });
});
