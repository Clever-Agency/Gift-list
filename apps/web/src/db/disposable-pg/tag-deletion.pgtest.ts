import { execFileSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { Client, type Pool } from "pg";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { createGift, updateGift } from "@/actions/gifts";
import { prisma } from "@/db/client";
import type { PrismaClient } from "@/db/generated/client";
import { approveCustomTag, deleteCatalogTag, deleteCustomTag } from "@/lib/custom-tag-store";
import { resolveDisposableTarget } from "./guard";

const { getSession } = vi.hoisted(function mockSession() {
  return { getSession: vi.fn() };
});
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession } } }));

let barrier: Client;
let listId: string;

const testDatabase = globalThis as typeof globalThis & {
  prisma?: PrismaClient;
  pgPool?: Pool;
};

beforeAll(async function prepareDatabase() {
  const target = resolveDisposableTarget();
  barrier = new Client({ connectionString: target.directUrl });
  await barrier.connect();
  const database = await barrier.query("SELECT current_database() AS name, version() AS version");
  expect(database.rows[0].name).toBe(target.database);
  console.info(database.rows[0].version);
  const tables = await barrier.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public'");
  expect(tables.rows).toHaveLength(0);
  vi.stubEnv("DATABASE_URL", target.databaseUrl);
  vi.stubEnv("DIRECT_URL", target.directUrl);
  const cli = fileURLToPath(new URL("../../../../../node_modules/prisma/build/index.js", import.meta.url));
  execFileSync(process.execPath, [cli, "migrate", "deploy"], {
    cwd: fileURLToPath(new URL("../../../", import.meta.url)),
    stdio: "pipe",
  });
  const owner = await prisma.user.create({
    data: {
      name: "Проверка", nameNormalized: "проверка",
      nick: "tagrace", nickNormalized: "tagrace", email: "tag-race@example.invalid",
    },
    select: { id: true },
  });
  const list = await prisma.list.create({ data: { ownerId: owner.id, publicToken: "tagrace01" } });
  listId = list.id;
  getSession.mockResolvedValue({ user: { id: owner.id }, session: { token: "test" } });
});

afterAll(async function finish() {
  try {
    await testDatabase.prisma?.$disconnect();
  } finally {
    try {
      await testDatabase.pgPool?.end();
    } finally {
      vi.unstubAllEnvs();
      await barrier?.end();
    }
  }
});

async function waitForBlockedTransactions(operation: Promise<unknown>, count: number, deadline: number) {
  let finished = false;
  function markFinished() {
    finished = true;
  }
  void operation.then(markFinished, markFinished);

  while (performance.now() < deadline) {
    if (finished) {
      await operation;
      throw new Error("Операция завершилась до снятия барьера");
    }
    // Вторая операция может ждать барьер напрямую либо через первую операцию.
    const result = await barrier.query<{ count: number }>(`
      WITH RECURSIVE waiters AS MATERIALIZED (
        SELECT pid, pg_blocking_pids(pid) AS blockers
        FROM (SELECT DISTINCT pid FROM pg_locks WHERE NOT granted AND pid IS NOT NULL) AS waiting
      ), queue(pid) AS (
        SELECT pg_backend_pid()
        UNION
        SELECT waiters.pid FROM waiters JOIN queue ON queue.pid = ANY(waiters.blockers)
      )
      SELECT (count(*) - 1)::int AS count FROM queue
    `);
    if (result.rows[0].count === count) return;
    await delay(10);
  }
  throw new Error(`У барьера не дождались операций: ${count}`);
}

async function raceTagOperations<Saved, Moderated>(
  save: () => Promise<Saved>,
  moderate: () => Promise<Moderated>,
  saveFirst: boolean,
): Promise<[Saved, Moderated]> {
  const pending: Promise<unknown>[] = [];
  let saved: Promise<Saved>;
  let moderated: Promise<Moderated>;
  await barrier.query("BEGIN");
  try {
    // Первая операция успевает прочитать состояние, но останавливается на записи.
    await barrier.query('LOCK TABLE "GiftTag" IN SHARE MODE');
    const deadline = performance.now() + 4000;
    if (saveFirst) {
      saved = save();
      pending.push(saved);
      await waitForBlockedTransactions(saved, 1, deadline);
      moderated = moderate();
      pending.push(moderated);
      await waitForBlockedTransactions(moderated, 2, deadline);
    } else {
      moderated = moderate();
      pending.push(moderated);
      await waitForBlockedTransactions(moderated, 1, deadline);
      saved = save();
      pending.push(saved);
      await waitForBlockedTransactions(saved, 2, deadline);
    }
  } finally {
    await barrier.query("ROLLBACK");
    await Promise.allSettled(pending);
  }
  return Promise.all([saved, moderated]);
}

for (const mode of ["create", "edit"] as const) {
  for (const first of ["save", "delete"] as const) {
    it(`${mode}: первой начинает операция ${first}`, async function race() {
      const key = `тег-${mode}-${first}`;
      const title = `Новое название ${key}`;
      const tags = [{ text: key.toUpperCase() }];
      const headers = new Headers();
      const seed = await prisma.gift.create({
        data: {
          title: "Исходное желание", listId, visibility: "SECRET",
          tags: { create: [{ customText: key }, { customText: "сохранить" }] },
        },
      });
      function save() {
        if (mode === "create") return createGift(headers, { title, tags });
        return updateGift(headers, seed.id, { title, tags: [...tags, { text: "сохранить" }] });
      }
      function remove() {
        return deleteCustomTag(key);
      }

      const [saved, removed] = await raceTagOperations(save, remove, first === "save");
      expect(removed).toEqual({ ok: true, removedTags: first === "save" && mode === "create" ? 2 : 1 });
      if (first === "save") {
        expect(saved).toMatchObject({ ok: true });
        expect(await prisma.gift.count({ where: { listId, title } })).toBe(1);
      } else {
        expect(saved).toMatchObject({ ok: false, code: "VALIDATION", reason: "CUSTOM_TAG_DELETED" });
        expect(await prisma.gift.count({ where: { listId, title } })).toBe(0);
      }
      expect(await prisma.giftTag.count({
        where: { customText: { in: [key, key.toUpperCase()] } },
      })).toBe(0);
      expect(await prisma.giftTag.count({ where: { giftId: seed.id, customText: "сохранить" } })).toBe(1);
      expect(await prisma.customTagModeration.findUnique({ where: { normalizedText: key } }))
        .toMatchObject({ decision: "DELETED" });
      expect(await save()).toMatchObject({ ok: false, reason: "CUSTOM_TAG_DELETED" });
    });
  }
}

for (const input of ["catalogId", "approvedText"] as const) {
  for (const first of ["save", "delete"] as const) {
    it(`удаление из каталога, ${input}: сначала ${first}`, async function raceCatalogDeletion() {
      const key = `кат-${input === "catalogId" ? "id" : "текст"}-${first}`;
      const title = `Каталог: ${key}`;
      const tag = await prisma.tag.create({
        data: { slug: `race-${input.toLowerCase()}-${first}`, labels: { ru: "Каталог" } },
      });
      const duplicate = await prisma.gift.create({
        data: {
          title: "Желание с фиксированным и своим тегом", listId, visibility: "SECRET",
          tags: { create: [
            { tagId: tag.id, aggregateEligible: true },
            { customText: key.toUpperCase() },
            { customText: "сохранить" },
          ] },
        },
      });
      await prisma.gift.create({
        data: {
          title: "Желание со своим тегом", listId, visibility: "SECRET",
          tags: { create: { customText: key } },
        },
      });
      expect(await approveCustomTag({ mode: "existing", normalizedText: key, tagId: tag.id }))
        .toEqual({ ok: true, tagId: tag.id, linkedTags: 1 });
      expect(await prisma.giftTag.findFirst({
        where: { giftId: duplicate.id, customText: key.toUpperCase() },
      })).toMatchObject({ tagId: null, aggregateEligible: false });

      const tags = input === "catalogId" ? [{ catalogId: tag.id }] : [{ text: key.toUpperCase() }];
      function save() {
        return createGift(new Headers(), { title, tags });
      }
      function remove() {
        return deleteCatalogTag(tag.id);
      }

      const [saved, removed] = await raceTagOperations(save, remove, first === "save");
      expect(removed).toEqual({ ok: true, removedTags: first === "save" ? 4 : 3 });
      const expectedFailure = input === "catalogId"
        ? { ok: false, code: "VALIDATION", field: "tags.0.catalogId" }
        : { ok: false, code: "VALIDATION", field: "tags.0.text", reason: "CUSTOM_TAG_DELETED" };
      expect(saved).toMatchObject(first === "save" ? { ok: true } : expectedFailure);
      expect(await prisma.gift.count({ where: { listId, title } })).toBe(first === "save" ? 1 : 0);
      expect(await prisma.giftTag.findMany({ where: { giftId: duplicate.id } }))
        .toMatchObject([{ customText: "сохранить", tagId: null }]);
      expect(await prisma.giftTag.count({
        where: { OR: [{ tagId: tag.id }, { customText: { in: [key, key.toUpperCase()] } }] },
      })).toBe(0);
      expect(await prisma.tag.findUnique({ where: { id: tag.id } })).toBeNull();
      expect(await prisma.customTagModeration.findUnique({ where: { normalizedText: key } }))
        .toMatchObject({ decision: "DELETED", tagId: null });
      expect(await save()).toMatchObject(expectedFailure);
    });
  }
}

for (const first of ["save", "approve"] as const) {
  it(`одобрение своего тега: сначала ${first}`, async function raceApproval() {
    const key = `одобрить-${first}`;
    const title = `Одобрение: ${key}`;
    const tag = await prisma.tag.create({
      data: { slug: `race-approve-${first}`, labels: { ru: "Каталог" } },
    });
    await prisma.gift.create({
      data: {
        title: "Желание для одобрения", listId, visibility: "SECRET",
        tags: { create: { customText: key } },
      },
    });
    function save() {
      return createGift(new Headers(), { title, tags: [{ text: key.toUpperCase() }] });
    }
    function approve() {
      return approveCustomTag({ mode: "existing", normalizedText: key, tagId: tag.id });
    }

    const [saved, approved] = await raceTagOperations(save, approve, first === "save");
    expect(saved).toMatchObject({ ok: true });
    expect(approved).toEqual({ ok: true, tagId: tag.id, linkedTags: first === "save" ? 2 : 1 });
    const gift = await prisma.gift.findFirstOrThrow({ where: { listId, title }, include: { tags: true } });
    expect(gift.tags).toMatchObject([{ tagId: tag.id, aggregateEligible: true }]);
  });
}

it("истечение времени ожидания блокировки тегов возвращает CONFLICT", async function tagLockTimeout() {
  const title = "Желание за барьером";
  let saved: ReturnType<typeof createGift> | undefined;
  await barrier.query("BEGIN");
  try {
    await barrier.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", ["gift-list:tag-moderation"]);
    saved = createGift(new Headers(), { title, tags: [{ text: "тайм-аут" }] });
    await waitForBlockedTransactions(saved, 1, performance.now() + 4000);
    await delay(5200);
  } finally {
    await barrier.query("ROLLBACK");
    if (saved) await Promise.allSettled([saved]);
  }
  expect(await saved).toMatchObject({ ok: false, code: "CONFLICT" });
  expect(await prisma.gift.count({ where: { listId, title } })).toBe(0);
});
