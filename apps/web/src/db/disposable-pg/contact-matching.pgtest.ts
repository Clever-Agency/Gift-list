import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { prisma } from "@/db/client";
import {
  addContactMatchBatch, clearContactMatches, commitContactMatch, readContactMatchVersion,
  saveMyPhone, startContactMatch,
} from "@/lib/contact-matching";
import { relationshipReader } from "@/lib/relationships";
import { resolveDisposableTarget } from "./guard";

vi.mock("server-only", () => ({}));

// Прогон принимает только отдельно созданную пустую локальную БД.
beforeAll(async function prepareContactDatabase() {
  const target = resolveDisposableTarget();
  const client = new Client({ connectionString: target.databaseUrl });
  await client.connect();
  try {
    const result = await client.query("SELECT count(*)::int AS n FROM pg_tables WHERE schemaname = 'public'");
    expect(result.rows[0].n).toBe(0);
  } finally {
    await client.end();
  }
  vi.stubEnv("DATABASE_URL", target.databaseUrl);
  vi.stubEnv("DIRECT_URL", target.directUrl);
  vi.stubEnv("CONTACT_MATCH_PEPPER", randomBytes(32).toString("hex"));
  vi.stubEnv("BETTER_AUTH_SECRET", randomBytes(32).toString("hex"));
  vi.stubEnv("BETTER_AUTH_URL", "http://127.0.0.1");
  vi.stubEnv("CRON_SECRET", randomBytes(32).toString("hex"));
  const cli = fileURLToPath(new URL("../../../../../node_modules/prisma/build/index.js", import.meta.url));
  execFileSync(process.execPath, [cli, "migrate", "deploy"], {
    cwd: fileURLToPath(new URL("../../../", import.meta.url)), stdio: "pipe",
  });
});

afterAll(function restoreEnvironment() {
  vi.unstubAllEnvs();
});

async function createPerson(nick: string) {
  return prisma.user.create({
    data: { name: nick, nameNormalized: nick, nick, nickNormalized: nick, email: nick + "@example.invalid" },
    select: { id: true },
  });
}

async function begin(scannerId: string, batches: number) {
  const revision = await readContactMatchVersion(scannerId);
  if (!revision.ok) throw new Error(revision.code);
  const started = await startContactMatch(scannerId, revision.data.version, batches);
  if (!started.ok) throw new Error(started.code);
  return started.data.scanId;
}

async function upload(scannerId: string, phones: string[]) {
  const scan = await begin(scannerId, phones.length ? 1 : 0);
  if (phones.length) expect((await addContactMatchBatch(scannerId, scan, 0, phones)).ok).toBe(true);
  return scan;
}

async function publish(scannerId: string, phones: string[]) {
  return commitContactMatch(scannerId, await upload(scannerId, phones));
}

// Ограждаем обе транзакции реальной блокировкой PostgreSQL и наблюдаем очередь
// до её освобождения. Порядок запуска промисов сам по себе порядка SQL не задаёт.
async function waitForAdvisoryWaiters(client: Client, count: number) {
  const deadline = Date.now() + 3_000;
  while (Date.now() < deadline) {
    const result = await client.query(`
      SELECT count(*)::int AS n FROM pg_locks WHERE locktype = 'advisory'
        AND NOT granted AND database = (SELECT oid FROM pg_database WHERE datname = current_database())
    `);
    if (result.rows[0].n >= count) return;
    await delay(10);
  }
  throw new Error("PostgreSQL transactions did not reach the lock");
}

it("сериализует публикацию с отзывом номера и Block в обоих порядках", async function queueTransactions() {
  const scanner = await createPerson("queuedscanner");
  const owner = await createPerson("queuedowner");
  const phone = "+12025550166";
  const client = new Client({ connectionString: resolveDisposableTarget().databaseUrl });
  await client.connect();
  try {
    for (const [mode, changeFirst] of [["phone", true], ["phone", false], ["block", true], ["block", false]] as const) {
      expect((await saveMyPhone(owner.id, phone)).ok).toBe(true);
      const scan = await upload(scanner.id, [phone]);
      await client.query("BEGIN");
      const work: Promise<{ ok: boolean }>[] = [];
      try {
        await client.query("SELECT pg_advisory_xact_lock(hashtextextended('contact-matching:phone-directory', 0))");
        async function change() {
          if (mode === "phone") return saveMyPhone(owner.id, null);
          await prisma.block.create({ data: { blockerId: owner.id, blockedId: scanner.id } });
          return { ok: true };
        }
        function commit() { return commitContactMatch(scanner.id, scan); }
        for (const execute of changeFirst ? [change, commit] : [commit, change]) {
          work.push(execute());
          await waitForAdvisoryWaiters(client, work.length);
        }
      } finally {
        await client.query("ROLLBACK");
        const settled = await Promise.all(work);
        expect(settled.every((result) => result.ok)).toBe(true);
      }
      if (mode === "block") await prisma.block.deleteMany({ where: { blockerId: owner.id, blockedId: scanner.id } });
      expect(await relationshipReader.relationsBetween(scanner.id, owner.id)).toMatchObject({ contactMatch: false });
    }
  } finally {
    await client.end();
  }
});

it("отзывает только нужное направление при конфликте, смене номера и пустой сверке", async function exerciseContactLifecycle() {
  const scanner = await createPerson("scanner");
  const owner = await createPerson("owner");
  const other = await createPerson("other");
  const original = "+12025550101";
  const replacement = "+12025550102";
  const ownPhone = "+12025550103";
  expect((await saveMyPhone(scanner.id, ownPhone)).ok).toBe(true);
  expect((await saveMyPhone(owner.id, original)).ok).toBe(true);
  expect((await publish(owner.id, [ownPhone])).ok).toBe(true);
  const matched = await publish(scanner.id, [ownPhone, original, original]);
  expect(matched).toMatchObject({ ok: true, data: { users: [{ nick: "owner", relationship: "NONE", subscribed: false }] } });
  expect(await relationshipReader.relationsBetween(scanner.id, owner.id)).toMatchObject({ contactMatch: true, friend: false, subscriber: false });
  expect(await saveMyPhone(other.id, original)).toMatchObject({ ok: false, code: "CONFLICT" });
  expect(await saveMyPhone(owner.id, ownPhone)).toMatchObject({ ok: false, code: "CONFLICT" });
  expect(await prisma.contactMatch.count()).toBe(2);
  for (const [order, phone] of [["changeFirst", replacement], ["commitFirst", null]] as const) {
    expect((await saveMyPhone(owner.id, original)).ok).toBe(true);
    const scan = await upload(scanner.id, [original]);
    if (order === "changeFirst") {
      expect((await saveMyPhone(owner.id, phone)).ok).toBe(true);
      expect(await commitContactMatch(scanner.id, scan)).toMatchObject({ ok: true, data: { users: [] } });
    } else {
      expect((await commitContactMatch(scanner.id, scan)).ok).toBe(true);
      expect((await saveMyPhone(owner.id, phone)).ok).toBe(true);
    }
    expect(await relationshipReader.relationsBetween(scanner.id, owner.id)).toMatchObject({ contactMatch: false });
    expect(await relationshipReader.relationsBetween(owner.id, scanner.id)).toMatchObject({ contactMatch: true });
  }
  expect(await prisma.user.findUniqueOrThrow({ where: { id: owner.id }, select: { phoneE164: true, phoneHmac: true } }))
    .toEqual({ phoneE164: null, phoneHmac: null });
  expect(await publish(owner.id, [])).toEqual({ ok: true, data: { users: [] } });
  expect(await prisma.contactMatch.count()).toBe(0);
});

it("публикует только полную книгу и отклоняет операции, задержавшиеся после отзыва", async function exerciseProtocol() {
  const scanner = await createPerson("publisher");
  const owner = await createPerson("candidate");
  const phone = "+12025550129";
  expect((await saveMyPhone(owner.id, phone)).ok).toBe(true);
  expect((await publish(scanner.id, [phone])).ok).toBe(true);
  const scan = await begin(scanner.id, 2);
  const numbers = Array.from({ length: 1_500 }, (_, i) => "+1202555" + String(2000 + i));
  expect((await addContactMatchBatch(scanner.id, scan, 0, numbers)).ok).toBe(true);
  expect((await addContactMatchBatch(scanner.id, scan, 0, numbers)).ok).toBe(true);
  expect(await commitContactMatch(scanner.id, scan)).toMatchObject({ ok: false, code: "CONFLICT" });
  expect(await relationshipReader.relationsBetween(scanner.id, owner.id)).toMatchObject({ contactMatch: true });
  expect((await addContactMatchBatch(scanner.id, scan, 1, [phone])).ok).toBe(true);
  const published = await commitContactMatch(scanner.id, scan);
  expect(published).toMatchObject({ ok: true, data: { users: [{ nick: "candidate" }] } });

  const interrupted = await upload(scanner.id, [phone]);
  const revision = await readContactMatchVersion(scanner.id);
  if (!revision.ok) throw new Error(revision.code);
  expect((await clearContactMatches(scanner.id, revision.data.version)).ok).toBe(true);
  expect(await startContactMatch(scanner.id, revision.data.version, 1)).toMatchObject({ ok: false, code: "CONFLICT" });
  expect(await commitContactMatch(scanner.id, interrupted)).toMatchObject({ ok: false, code: "CONFLICT" });
  expect(await clearContactMatches(scanner.id, revision.data.version)).toMatchObject({ ok: false, code: "CONFLICT" });
  expect(await relationshipReader.relationsBetween(scanner.id, owner.id)).toMatchObject({ contactMatch: false });

  const pending = await upload(scanner.id, [phone]);
  const block = await prisma.block.create({ data: { blockerId: owner.id, blockedId: scanner.id } });
  await prisma.block.delete({ where: { id: block.id } });
  expect(await commitContactMatch(scanner.id, pending)).toMatchObject({ ok: true, data: { users: [] } });
  expect(await relationshipReader.relationsBetween(scanner.id, owner.id)).toMatchObject({ contactMatch: false });
});
