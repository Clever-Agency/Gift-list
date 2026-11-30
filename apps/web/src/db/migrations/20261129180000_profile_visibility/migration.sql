-- CLE-154 (Story 7.7, D-73, D-74, AD-7, AD-29): the optional year of birth and
-- the three levels of «Кто видит мои данные». Expand only: nothing is dropped;
-- the one-time backfill touches only the rows whose old switch was off.
-- `profileVisibleToFriends` stays until the separate late contract card; the
-- server writes both columns and reads `profileVisibility`. Prisma does not
-- model CHECK constraints, so the year range is written here by hand.

-- CreateEnum
CREATE TYPE "ProfileVisibility" AS ENUM ('NOBODY', 'FRIENDS', 'EVERYONE');

-- AlterTable
-- `FRIENDS` matches the old switch and is the default for a new account.
ALTER TABLE "User"
    ADD COLUMN "birthYear" INTEGER,
    ADD COLUMN "profileVisibility" "ProfileVisibility" NOT NULL DEFAULT 'FRIENDS';

-- Backfill (D-74): a switch that was off becomes NOBODY. An account that kept
-- the switch on already reads FRIENDS: `ADD COLUMN ... NOT NULL DEFAULT
-- 'FRIENDS'` fills every existing row in the catalog without rewriting it (no
-- table rewrite since PostgreSQL 11), so those rows need nothing and must stay
-- byte- and version-identical. Rewriting all rows here would bump `xmin` of
-- profiles whose value is already right; the search suite on disposable
-- PostgreSQL asserts that a later deploy leaves untouched rows alone.
UPDATE "User"
SET "profileVisibility" = 'NOBODY'::"ProfileVisibility"
WHERE "profileVisibleToFriends" = false;

-- The year is optional and is never shown to anyone but the owner (AD-29,
-- FR-58). Lower bound is fixed; the upper bound is the current year, so a
-- future year is refused at write time. The constraint only loosens with time,
-- therefore no stored value can become invalid after a restore.
ALTER TABLE "User" ADD CONSTRAINT "User_birth_year_range_check" CHECK (
    "birthYear" IS NULL
    OR "birthYear" BETWEEN 1900 AND EXTRACT(YEAR FROM CURRENT_DATE)::int
);
