/**
 * CLE-157 (Story 10.3/10.4, AD-22, AD-27, AD-31): the expand migration of the
 * translation tables on a disposable PostgreSQL.
 *
 * The suite first applies every migration older than
 * `20261129120000_content_translations`, writes rows that look like the data
 * that already exists on staging (a draft collection, its idea, catalog tags
 * with several languages in the JSON `labels`, and moderation decisions), then
 * applies the new migration and checks the backfill. It never touches any
 * database except the `DISPOSABLE_*` target checked by `guard.ts`.
 *
 * It is not part of `npm test`: `vitest.pg-translations.config.ts` collects this
 * file and `npm run verify:translations-postgres -w @gift-list/web` runs it in
 * CI against a fresh PostgreSQL 17/18 in UTF-8.
 */

import { execFileSync } from "node:child_process";
import { cp, mkdir, mkdtempDisposable, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_LOCALE } from "@gift-list/contracts";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { checkDisposableCluster } from "./cluster-preflight";
import { describeDisposableTarget, resolveDisposableTarget, type DisposableTarget } from "./guard";

const MIGRATION_NAME = "20261129120000_content_translations";
const migrations = new URL("../migrations/", import.meta.url);
const webDirectory = fileURLToPath(new URL("../../../", import.meta.url));
const prismaSchema = fileURLToPath(new URL("../schema.prisma", import.meta.url));
const prismaCli = fileURLToPath(new URL("build/index.js", import.meta.resolve("prisma/package.json")));

const COLLECTION_ID = "coll_legacy";
const ITEM_ID = "item_legacy";
const TAG_ID = "tag_legacy";
const EMPTY_TAG_ID = "tag_empty";
const MODERATION_APPROVED_ID = "moderation_approved";
const MODERATION_REJECTED_ID = "moderation_rejected";
const STAMP = "2026-11-20T10:00:00.123Z";

let target!: DisposableTarget;
let sql!: Client;
let fixtureDirectory = "";
let removeFixture: (() => Promise<void>) | undefined;

function runMigrate(env: NodeJS.ProcessEnv): void {
  execFileSync(
    process.execPath,
    [prismaCli, "migrate", "deploy", "--config", join(fixtureDirectory, "prisma.config.mjs")],
    { cwd: webDirectory, env, stdio: "pipe", timeout: 240_000 },
  );
}

/**
 * The gate and the empty-database check run before any migration, so a shared
 * or half-used database is refused instead of being changed.
 */
async function ensureEmptyDisposableDatabase(client: Client): Promise<void> {
  const settings = await client.query<{ database: string; version: string; encoding: string }>(
    `SELECT current_database() AS database,
            current_setting('server_version') AS version,
            current_setting('server_encoding') AS encoding
     FROM pg_database
     WHERE datname = current_database()`,
  );
  const row = settings.rows[0];
  expect(row?.database, "клиент подключён не к одноразовой базе").toBe(target.database);
  checkDisposableCluster({
    serverVersion: row?.version ?? "",
    serverEncoding: row?.encoding ?? "",
    pinnedMajor: process.env.DISPOSABLE_PG_MAJOR,
  });

  const tables = await client.query<{ count: number }>(
    `SELECT count(*)::int AS count
       FROM pg_tables
      WHERE schemaname NOT IN ('pg_catalog', 'information_schema')`,
  );
  expect(tables.rows[0]?.count, "нужна новая пустая одноразовая база").toBe(0);
}

/** Migrations older than the one under test, copied into a temporary history. */
async function prepareFixtureDirectory(): Promise<NodeJS.ProcessEnv> {
  const fixture = await mkdtempDisposable(join(tmpdir(), "gift-translations-migrations-"));
  fixtureDirectory = fixture.path;
  removeFixture = function removeTemporaryHistory() {
    return fixture.remove();
  };
  const history = join(fixture.path, "migrations");
  const config = join(fixture.path, "prisma.config.mjs");
  const emptyEnv = join(fixture.path, "empty.env");
  await mkdir(history);
  await writeFile(emptyEnv, "");
  await writeFile(
    config,
    `export default {
      schema: ${JSON.stringify(prismaSchema)},
      migrations: { path: ${JSON.stringify(history)} },
      datasource: { url: process.env.DIRECT_URL },
    };\n`,
  );
  await cp(new URL("migration_lock.toml", migrations), join(history, "migration_lock.toml"));
  const entries = await readdir(migrations, { withFileTypes: true });
  const earlier = entries.filter(function isEarlier(entry) {
    return entry.isDirectory() && entry.name < MIGRATION_NAME;
  });
  for (const entry of earlier) {
    await cp(new URL(`${entry.name}/`, migrations), join(history, entry.name), { recursive: true });
  }

  return {
    ...process.env,
    DATABASE_URL: target.databaseUrl,
    DIRECT_URL: target.directUrl,
    DOTENV_CONFIG_PATH: emptyEnv,
    PGSSLMODE: undefined,
    PGSSLNEGOTIATION: undefined,
  };
}

async function applyNewMigration(env: NodeJS.ProcessEnv): Promise<void> {
  const history = join(fixtureDirectory, "migrations");
  await cp(new URL(`${MIGRATION_NAME}/`, migrations), join(history, MIGRATION_NAME), {
    recursive: true,
  });
  runMigrate(env);
}

async function countTranslations(table: string, column: string, id: string): Promise<number> {
  const result = await sql.query<{ count: number }>(
    `SELECT count(*)::int AS count FROM "${table}" WHERE "${column}" = $1`,
    [id],
  );
  return result.rows[0]?.count ?? -1;
}

async function expectPostgresError(
  text: string,
  values: readonly unknown[],
  code: string,
): Promise<void> {
  try {
    await sql.query(text, [...values]);
  } catch (error) {
    expect((error as { code?: string }).code).toBe(code);
    return;
  }
  throw new Error(`ожидалась ошибка PostgreSQL ${code} для: ${text}`);
}

describe.sequential("content translations migration on disposable PostgreSQL", function suite() {
  beforeAll(async function migrateDisposableDatabase() {
    target = resolveDisposableTarget();
    sql = new Client({ connectionString: target.directUrl });
    await sql.connect();
    await ensureEmptyDisposableDatabase(sql);
    console.log(`Одноразовая база: ${describeDisposableTarget(target)}`);

    const env = await prepareFixtureDirectory();
    runMigrate(env);

    await sql.query(
      `INSERT INTO "EditorialCollection"
         ("id", "title", "description", "coverImageUrl", "publishedAt", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, NULL, NULL, $4, $4)`,
      [COLLECTION_ID, "Осенние идеи", "Подборка в черновике", STAMP],
    );
    await sql.query(
      `INSERT INTO "EditorialItem"
         ("id", "collectionId", "title", "description", "linkUrl", "imageUrl", "position", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, NULL, NULL, NULL, 0, $4, $4)`,
      [ITEM_ID, COLLECTION_ID, "Свитер с оленями", STAMP],
    );
    await sql.query(
      `INSERT INTO "Tag" ("id", "slug", "labels", "createdAt", "updatedAt")
       VALUES ($1, $2, $3::jsonb, $4, $4)`,
      [
        TAG_ID,
        "legacy-tag",
        JSON.stringify({
          ru: "мечта",
          en: "Dream",
          DE: "Wunsch",
          blank: "   ",
          empty: "",
          nothing: null,
          number: 42,
        }),
        STAMP,
      ],
    );
    await sql.query(
      `INSERT INTO "Tag" ("id", "slug", "labels", "createdAt", "updatedAt")
       VALUES ($1, $2, $3::jsonb, $4, $4)`,
      [EMPTY_TAG_ID, "empty-labels", JSON.stringify({ ru: "" }), STAMP],
    );
    await sql.query(
      `INSERT INTO "CustomTagModeration" ("id", "normalizedText", "decision", "tagId", "decidedAt")
       VALUES ($1, $2, 'APPROVED', $3, NOW()), ($4, $5, 'REJECTED', NULL, NOW())`,
      [MODERATION_APPROVED_ID, "мечта", TAG_ID, MODERATION_REJECTED_ID, "не хочу"],
    );

    await applyNewMigration(env);
  }, 300_000);

  afterAll(async function closeDisposableConnections() {
    await sql?.end();
    await removeFixture?.();
  }, 60_000);

  it("applies the new migration after the existing history", async function migrationRecorded() {
    const rows = await sql.query<{ migration_name: string; finished_at: Date | null }>(
      `SELECT migration_name, finished_at
         FROM "_prisma_migrations"
        WHERE migration_name = $1`,
      [MIGRATION_NAME],
    );
    expect(rows.rows).toHaveLength(1);
    expect(rows.rows[0]?.finished_at).not.toBeNull();
  });

  it("copies the collection and idea texts into the default locale", async function textBackfill() {
    const collection = await sql.query<{
      locale: string;
      title: string;
      description: string | null;
      updatedAt: Date;
    }>(
      `SELECT "locale", "title", "description", "updatedAt"
         FROM "EditorialCollectionTranslation"
        WHERE "collectionId" = $1`,
      [COLLECTION_ID],
    );
    expect(collection.rows).toEqual([
      {
        locale: DEFAULT_LOCALE,
        title: "Осенние идеи",
        description: "Подборка в черновике",
        updatedAt: new Date(STAMP),
      },
    ]);

    const item = await sql.query<{ locale: string; title: string; description: string | null }>(
      `SELECT "locale", "title", "description"
         FROM "EditorialItemTranslation"
        WHERE "itemId" = $1`,
      [ITEM_ID],
    );
    expect(item.rows).toEqual([
      { locale: DEFAULT_LOCALE, title: "Свитер с оленями", description: null },
    ]);
  });

  it("expands the tag labels JSON and skips blank, null or non-string captions", async function labelsBackfill() {
    const rows = await sql.query<{ locale: string; label: string }>(
      `SELECT "locale", "label"
         FROM "TagTranslation"
        WHERE "tagId" = $1
        ORDER BY "locale"`,
      [TAG_ID],
    );
    expect(rows.rows).toEqual([
      { locale: "de", label: "Wunsch" },
      { locale: "en", label: "Dream" },
      { locale: "ru", label: "мечта" },
    ]);
    expect(await countTranslations("TagTranslation", "tagId", EMPTY_TAG_ID)).toBe(0);
  });

  it("keeps the old columns as the source until the contract migration", async function legacyColumns() {
    const collection = await sql.query<{ title: string; description: string | null }>(
      `SELECT "title", "description" FROM "EditorialCollection" WHERE "id" = $1`,
      [COLLECTION_ID],
    );
    expect(collection.rows).toEqual([
      { title: "Осенние идеи", description: "Подборка в черновике" },
    ]);

    const tag = await sql.query<{ labels: Record<string, string | null> }>(
      `SELECT "labels" FROM "Tag" WHERE "id" = $1`,
      [TAG_ID],
    );
    expect(tag.rows[0]?.labels).toMatchObject({ ru: "мечта", en: "Dream", DE: "Wunsch" });
  });

  it("refuses a second row for the same language and a blank translated title", async function constraints() {
    await expectPostgresError(
      `INSERT INTO "EditorialCollectionTranslation" ("collectionId", "locale", "title", "updatedAt")
       VALUES ($1, $2, 'Дубль', NOW())`,
      [COLLECTION_ID, DEFAULT_LOCALE],
      "23505",
    );
    await expectPostgresError(
      `INSERT INTO "EditorialCollectionTranslation" ("collectionId", "locale", "title", "updatedAt")
       VALUES ($1, 'en', '   ', NOW())`,
      [COLLECTION_ID],
      "23514",
    );
    await expectPostgresError(
      `INSERT INTO "EditorialCollectionTranslation" ("collectionId", "locale", "title", "updatedAt")
       VALUES ($1, 'EN', 'Title', NOW())`,
      [COLLECTION_ID],
      "23514",
    );
  });

  it("accepts a DELETED decision only without a catalog tag", async function deletedDecision() {
    const values = await sql.query<{ values: string[] }>(
      `SELECT enum_range(NULL::"CustomTagDecision")::text[] AS values`,
    );
    expect(values.rows[0]?.values).toContain("DELETED");

    const id = "moderation_deleted";
    await sql.query(
      `INSERT INTO "CustomTagModeration" ("id", "normalizedText", "decision", "tagId", "decidedAt")
       VALUES ($1, $2, 'DELETED', NULL, NOW())`,
      [id, "удалённый"],
    );
    expect(
      await sql.query(`SELECT 1 FROM "CustomTagModeration" WHERE "id" = $1`, [id]),
    ).toHaveProperty("rowCount", 1);

    await expectPostgresError(
      `INSERT INTO "CustomTagModeration" ("id", "normalizedText", "decision", "tagId", "decidedAt")
       VALUES ($1, $2, 'DELETED', $3, NOW())`,
      ["moderation_deleted_with_tag", "удалённый с тегом", TAG_ID],
      "23514",
    );
  });

  it("runs a second deploy as a no-op", async function idempotentDeploy() {
    const before = await sql.query<{ count: number }>(
      `SELECT count(*)::int AS count FROM "TagTranslation"`,
    );
    applyNewMigrationSafely();
    const after = await sql.query<{ count: number }>(
      `SELECT count(*)::int AS count FROM "TagTranslation"`,
    );
    expect(after.rows[0]?.count).toBe(before.rows[0]?.count);
  });

  it("removes translations together with their collection", async function cascade() {
    await sql.query(
      `INSERT INTO "EditorialCollection" ("id", "title", "description", "coverImageUrl", "publishedAt", "createdAt", "updatedAt")
       VALUES ('coll_cascade', 'Временная', NULL, NULL, NULL, NOW(), NOW())`,
    );
    await sql.query(
      `INSERT INTO "EditorialCollectionTranslation" ("collectionId", "locale", "title", "updatedAt")
       VALUES ('coll_cascade', $1, 'Временная', NOW())`,
      [DEFAULT_LOCALE],
    );
    await sql.query(`DELETE FROM "EditorialCollection" WHERE "id" = 'coll_cascade'`);
    expect(await countTranslations("EditorialCollectionTranslation", "collectionId", "coll_cascade")).toBe(0);
  });
});

/** The whole history is in place now; a repeated deploy must write nothing. */
function applyNewMigrationSafely(): void {
  runMigrate({
    ...process.env,
    DATABASE_URL: target.databaseUrl,
    DIRECT_URL: target.directUrl,
    DOTENV_CONFIG_PATH: join(fixtureDirectory, "empty.env"),
    PGSSLMODE: undefined,
    PGSSLNEGOTIATION: undefined,
  });
}
