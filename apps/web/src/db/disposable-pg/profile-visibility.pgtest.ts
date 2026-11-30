/**
 * CLE-154 (Story 7.7, D-73, D-74, AD-7, AD-29): the profile visibility migration
 * on a real PostgreSQL.
 *
 * This file is NOT part of `npm test`: `vitest.config.ts` collects only
 * `src/**\/*.test.{ts,tsx}`, while this file is matched by
 * `vitest.pg-profile-visibility.config.ts` and the
 * `verify:profile-visibility-pg` script. Running it without a safe target fails
 * at `resolveDisposableTarget()` before any connection; it never falls back to
 * `DATABASE_URL`/`DIRECT_URL` or `apps/web/.env`.
 *
 * The point of the run is the data migration itself, which a plain
 * `migrate deploy` on an empty database cannot show: the suite copies the
 * schema and the migrations into a temporary directory, applies every migration
 * BEFORE `20261129180000_profile_visibility`, inserts legacy accounts with the
 * old `profileVisibleToFriends` switch set to true and false, and only then
 * applies the new migration. It asserts the backfill, the `FRIENDS` default for
 * a new account, the year CHECK (1899 and next year refused, 1900, the current
 * year and null accepted) and that the old column is still there. It also keeps
 * the backfill honest about untouched rows: an account that kept the switch on
 * already has FRIENDS from the column default, so the migration must not write
 * to it — its `xmin` stays the same (the search suite relies on that too).
 *
 * Required process-local environment (PowerShell example, no `.env` edit):
 *
 *   $env:DISPOSABLE_DATABASE_URL = "postgresql://postgres:secret@127.0.0.1:58364/gift_f5_profilevisibility"
 *   $env:DISPOSABLE_DIRECT_URL   = $env:DISPOSABLE_DATABASE_URL
 *   $env:DISPOSABLE_PG_CONFIRM   = "gift_f5_profilevisibility"
 *   npm run verify:profile-visibility-pg -w @gift-list/web
 *
 * The database must be new and empty. Cluster: PostgreSQL 17 or 18 in UTF-8
 * (the same rule as `verify.pgtest.ts`). Evidence is written next to the other
 * fixup artifacts, without credentials.
 */

import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  checkDisposableCluster,
  DisposablePgClusterRefusal,
  SUPPORTED_PG_MAJORS,
} from "./cluster-preflight";
import {
  describeDisposableTarget,
  DisposablePgRefusal,
  resolveDisposableTarget,
  type DisposableTarget,
} from "./guard";

const DB_DIR = fileURLToPath(new URL("..", import.meta.url));
const WEB_DIR = fileURLToPath(new URL("../../../", import.meta.url));
const MIGRATIONS_DIR = join(DB_DIR, "migrations");
const SCHEMA_FILE = join(DB_DIR, "schema.prisma");
const REPO_ROOT = fileURLToPath(new URL("../../../../../", import.meta.url));
const PRISMA_CLI = join(REPO_ROOT, "node_modules", "prisma", "build", "index.js");
const EVIDENCE_DIR = join(
  REPO_ROOT,
  "_bmad-output",
  "implementation-artifacts",
  "opencode-microtasks",
);
const MIGRATION_NAME = "20261129180000_profile_visibility";

let target!: DisposableTarget;
let client!: Client;
let tempDir = "";
let configPath = "";
let tempMigrations = "";
let serverVersion = "";
let serverEncoding = "";
const evidence: string[] = [];
let visibleUserId = "";
let hiddenUserId = "";
let visibleVersionBefore = "";
let hiddenVersionBefore = "";

function record(line: string): void {
  evidence.push(`- ${line}`);
}

function resolveTargetOrReport(): DisposableTarget {
  try {
    return resolveDisposableTarget();
  } catch (error) {
    if (error instanceof DisposablePgRefusal) {
      console.error(`\n${error.message}\n`);
      console.error(
        "Set DISPOSABLE_DATABASE_URL, DISPOSABLE_DIRECT_URL and DISPOSABLE_PG_CONFIRM " +
          "for a new, empty, loopback database. See the header of profile-visibility.pgtest.ts.",
      );
    }
    throw error;
  }
}

function checkClusterOrReport(input: {
  serverVersion: string;
  serverEncoding: string;
  pinnedMajor: string | undefined;
}): { serverVersion: string; serverEncoding: string } {
  try {
    return checkDisposableCluster(input);
  } catch (error) {
    if (error instanceof DisposablePgClusterRefusal) {
      console.error(`\n${error.message}\n`);
      console.error(
        "The disposable run needs PostgreSQL 17 or 18 created with UTF-8. " +
          "See the header of profile-visibility.pgtest.ts.",
      );
    }
    throw error;
  }
}

function scrub(text: string): string {
  return text.split(target.password).join("***");
}

function runPrisma(args: readonly string[]): string {
  const result = spawnSync(process.execPath, [PRISMA_CLI, ...args], {
    cwd: WEB_DIR,
    env: {
      ...process.env,
      // Process-local overrides only; the temporary config module does not read
      // `.env`, so a repository file cannot supply or override the target.
      DATABASE_URL: target.databaseUrl,
      DIRECT_URL: target.directUrl,
      PRISMA_HIDE_UPDATE_MESSAGE: "1",
    },
    encoding: "utf8",
    timeout: 240_000,
  });

  const output = scrub(`${result.stdout ?? ""}${result.stderr ?? ""}`.trim());
  if (result.status !== 0) {
    throw new Error(`prisma ${args.join(" ")} exited with ${String(result.status)}\n${output}`);
  }

  record(`prisma ${args.join(" ")}: exit 0`);
  return output;
}

/**
 * Prisma reads `migrations.path` from the config module, so the temporary copy
 * of the migrations points at a directory where the new migration can appear
 * between two deploys while the repository stays untouched.
 */
function writeTempConfig(): string {
  const path = join(tempDir, "prisma.config.mjs");
  writeFileSync(
    path,
    [
      "export default {",
      `  schema: ${JSON.stringify(SCHEMA_FILE)},`,
      `  migrations: { path: ${JSON.stringify(tempMigrations)} },`,
      "  datasource: { url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? \"\" },",
      "};",
      "",
    ].join("\n"),
    "utf8",
  );
  return path;
}

async function insertLegacyUser(visibleToFriends: boolean): Promise<string> {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12);
  const id = `pv_${suffix}`;
  await client.query(
    `INSERT INTO "User"
       ("id", "name", "nameNormalized", "email", "nick", "nickNormalized",
        "updatedAt", "profileVisibleToFriends")
     VALUES ($1, $2, $2, $3, $4, $4, NOW(), $5)`,
    [id, `PV ${suffix}`, `${suffix}@pv.invalid`, `pv${suffix}`, visibleToFriends],
  );
  return id;
}

async function readVisibility(id: string): Promise<string> {
  const result = await client.query<{ profileVisibility: string }>(
    `SELECT "profileVisibility" FROM "User" WHERE "id" = $1`,
    [id],
  );
  return result.rows[0]?.profileVisibility ?? "";
}

/**
 * `xmin` is the transaction that last wrote the row. A migration that rewrites
 * a row that already holds the right value bumps it, so comparing the value
 * before and after the deploy shows whether the row was written at all.
 */
async function readVersion(id: string): Promise<string> {
  const result = await client.query<{ version: string }>(
    `SELECT xmin::text AS version FROM "User" WHERE "id" = $1`,
    [id],
  );
  return result.rows[0]?.version ?? "";
}

async function expectPostgresError(
  sql: string,
  values: readonly unknown[],
  code: string,
): Promise<void> {
  try {
    await client.query(sql, [...values]);
  } catch (error) {
    expect((error as { code?: string }).code, sql).toBe(code);
    return;
  }
  throw new Error(`expected PostgreSQL error ${code} for: ${sql}`);
}

describe.sequential("profile visibility migration (Story 7.7, AD-7, AD-29)", () => {
  beforeAll(async () => {
    target = resolveTargetOrReport();
    process.env.DATABASE_URL = target.databaseUrl;
    process.env.DIRECT_URL = target.directUrl;
    tempDir = mkdtempSync(join(tmpdir(), "gift-list-profile-visibility-"));
    record(`target: ${describeDisposableTarget(target)}`);

    client = new Client({ connectionString: target.directUrl });
    await client.connect();

    const identity = await client.query<{ database: string; version: string; encoding: string }>(
      `SELECT current_database() AS database,
              current_setting('server_version') AS version,
              current_setting('server_encoding') AS encoding`,
    );
    expect(identity.rows[0]?.database).toBe(target.database);
    const cluster = checkClusterOrReport({
      serverVersion: identity.rows[0]?.version ?? "",
      serverEncoding: identity.rows[0]?.encoding ?? "",
      pinnedMajor: process.env.DISPOSABLE_PG_MAJOR,
    });
    serverVersion = cluster.serverVersion;
    serverEncoding = cluster.serverEncoding;
    record(
      `server: PostgreSQL ${serverVersion}, server_encoding ${serverEncoding}, ` +
        `supported ${SUPPORTED_PG_MAJORS.join("/")}`,
    );

    const empty = await client.query<{ count: number }>(
      `SELECT count(*)::int AS count
         FROM pg_tables
        WHERE schemaname NOT IN ('pg_catalog', 'information_schema')`,
    );
    expect(empty.rows[0]?.count, "target must have no tables before migrate").toBe(0);
    record("preflight: 0 user tables, target is empty");

    // Prisma reads the migrations path from the config module, so the run uses
    // a temporary copy where the new migration can appear between two deploys.
    tempMigrations = join(tempDir, "migrations");
    cpSync(SCHEMA_FILE, join(tempDir, "schema.prisma"));
    cpSync(MIGRATIONS_DIR, tempMigrations, { recursive: true });
    rmSync(join(tempMigrations, MIGRATION_NAME), { recursive: true, force: true });
    configPath = writeTempConfig();
    record("temporary migrations copy: every migration except the new one");

    runPrisma(["migrate", "deploy", "--config", configPath]);
  }, 300_000);

  afterAll(async () => {
    try {
      await client?.end();
    } catch {
      // Ignore a double close: the evidence below still reflects the run.
    }
    if (tempDir !== "") rmSync(tempDir, { recursive: true, force: true });

    if (evidence.length === 0) return;
    mkdirSync(EVIDENCE_DIR, { recursive: true });
    const stamp = new Date().toISOString().replaceAll(":", "").replace(/\..+$/, "");
    const path = join(EVIDENCE_DIR, `cle-154-pg-evidence-${stamp}.md`);
    const body = [
      "# CLE-154 — profile visibility migration on a disposable PostgreSQL",
      "",
      `Run: ${new Date().toISOString()}`,
      `Target: ${describeDisposableTarget(target)}`,
      `PostgreSQL: ${serverVersion}, server_encoding: ${serverEncoding}`,
      "",
      "This evidence is valid only for the disposable target above. It is not a",
      "check of any live, shared or production database.",
      "",
      ...evidence,
      "",
    ].join("\n");
    writeFileSync(path, body, "utf8");
    console.log(`CLE-154 evidence: ${path}`);
  }, 60_000);

  it("starts without the new column and keeps legacy accounts on the old switch", async () => {
    const columns = await client.query<{ count: number }>(
      `SELECT count(*)::int AS count
         FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'User'
          AND column_name IN ('birthYear', 'profileVisibility')`,
    );
    expect(columns.rows[0]?.count).toBe(0);
    const enumType = await client.query<{ count: number }>(
      `SELECT count(*)::int AS count FROM pg_type WHERE typname = 'ProfileVisibility'`,
    );
    expect(enumType.rows[0]?.count).toBe(0);
    record("before the new migration: no birthYear, no profileVisibility, no enum");

    visibleUserId = await insertLegacyUser(true);
    hiddenUserId = await insertLegacyUser(false);
    visibleVersionBefore = await readVersion(visibleUserId);
    hiddenVersionBefore = await readVersion(hiddenUserId);
    record("legacy rows inserted: profileVisibleToFriends true and false");
  });

  it("creates the enum and the columns, and backfills only the switched-off accounts", async () => {
    cpSync(
      join(MIGRATIONS_DIR, MIGRATION_NAME),
      join(tempMigrations, MIGRATION_NAME),
      { recursive: true },
    );
    runPrisma(["migrate", "deploy", "--config", configPath]);

    const enumValues = await client.query<{ enumlabel: string }>(
      `SELECT e.enumlabel
         FROM pg_enum e
         JOIN pg_type t ON t.oid = e.enumtypid
        WHERE t.typname = 'ProfileVisibility'
        ORDER BY e.enumsortorder`,
    );
    expect(enumValues.rows.map(function label(row) {
      return row.enumlabel;
    })).toEqual(["NOBODY", "FRIENDS", "EVERYONE"]);
    record("enum ProfileVisibility: NOBODY, FRIENDS, EVERYONE");

    expect(await readVisibility(visibleUserId)).toBe("FRIENDS");
    expect(await readVisibility(hiddenUserId)).toBe("NOBODY");
    record("backfill: profileVisibleToFriends=true → FRIENDS, false → NOBODY");

    // The switch was on: the value comes from the column default, so the
    // backfill must not have written the row at all.
    expect(await readVersion(visibleUserId)).toBe(visibleVersionBefore);
    // The switch was off: this row is exactly the one the backfill updates.
    expect(await readVersion(hiddenUserId)).not.toBe(hiddenVersionBefore);
    record("backfill: the row with the switch on was not rewritten (same xmin), the switched-off one was");

    const column = await client.query<{ is_nullable: string; column_default: string | null }>(
      `SELECT is_nullable, column_default
         FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'User'
          AND column_name = 'profileVisibility'`,
    );
    expect(column.rows[0]?.is_nullable).toBe("NO");
    expect(column.rows[0]?.column_default).toContain("FRIENDS");
    record("profileVisibility: NOT NULL, default FRIENDS");
  });

  it("defaults a new account to FRIENDS and keeps the old column intact", async () => {
    const suffix = randomUUID().replaceAll("-", "").slice(0, 12);
    const newUserId = `pv_new_${suffix}`;
    await client.query(
      `INSERT INTO "User"
         ("id", "name", "nameNormalized", "email", "nick", "nickNormalized", "updatedAt")
       VALUES ($1, $2, $2, $3, $4, $4, NOW())`,
      [newUserId, `PV new ${suffix}`, `new-${suffix}@pv.invalid`, `pvnew${suffix}`],
    );
    expect(await readVisibility(newUserId)).toBe("FRIENDS");

    const legacy = await client.query<{ is_nullable: string; data_type: string }>(
      `SELECT is_nullable, data_type
         FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'User'
          AND column_name = 'profileVisibleToFriends'`,
    );
    expect(legacy.rows[0]?.data_type).toBe("boolean");
    expect(legacy.rows[0]?.is_nullable).toBe("NO");
    const kept = await client.query<{ profileVisibleToFriends: boolean }>(
      `SELECT "profileVisibleToFriends" FROM "User" WHERE "id" = $1`,
      [hiddenUserId],
    );
    expect(kept.rows[0]?.profileVisibleToFriends).toBe(false);
    record("new account: FRIENDS by default; old boolean column still present and unchanged");
  });

  it("refuses 1899 and the next year, and accepts 1900, the current year and null", async () => {
    const year = await client.query<{ year: number }>(
      `SELECT EXTRACT(YEAR FROM CURRENT_DATE)::int AS year`,
    );
    const currentYear = year.rows[0]?.year ?? new Date().getFullYear();

    await expectPostgresError(
      `UPDATE "User" SET "birthYear" = 1899 WHERE "id" = $1`,
      [visibleUserId],
      "23514",
    );
    await expectPostgresError(
      `UPDATE "User" SET "birthYear" = $1 WHERE "id" = $2`,
      [currentYear + 1, visibleUserId],
      "23514",
    );
    record(`CHECK: 1899 and ${currentYear + 1} refused (23514)`);

    for (const accepted of [1900, currentYear]) {
      await client.query(`UPDATE "User" SET "birthYear" = $1 WHERE "id" = $2`, [
        accepted,
        visibleUserId,
      ]);
    }
    await client.query(`UPDATE "User" SET "birthYear" = NULL WHERE "id" = $1`, [visibleUserId]);
    record(`CHECK: 1900, ${currentYear} and null accepted`);

    const constraint = await client.query<{ count: number }>(
      `SELECT count(*)::int AS count
         FROM pg_constraint
        WHERE conrelid = '"User"'::regclass
          AND conname = 'User_birth_year_range_check'`,
    );
    expect(constraint.rows[0]?.count).toBe(1);
  });

  it("runs a second deploy as a no-op and keeps the backfilled values", async () => {
    const before = await client.query<{ count: number }>(
      `SELECT count(*)::int AS count FROM "_prisma_migrations"`,
    );

    runPrisma(["migrate", "deploy", "--config", configPath]);

    const after = await client.query<{ count: number }>(
      `SELECT count(*)::int AS count FROM "_prisma_migrations"`,
    );
    expect(after.rows[0]?.count).toBe(before.rows[0]?.count);
    expect(await readVisibility(visibleUserId)).toBe("FRIENDS");
    expect(await readVisibility(hiddenUserId)).toBe("NOBODY");
    record("second deploy: migration history unchanged, backfill values kept");
  });
});
