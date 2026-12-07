import { createHmac } from "node:crypto";
import { MAX_CONTACT_PHONES_PER_BATCH, type ContactMatchBody } from "@gift-list/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, GET, POST } from "@/app/api/v1/contacts/match/route";

const db = vi.hoisted(function mockDatabase() {
  return {
    $transaction: vi.fn(),
    $executeRaw: vi.fn(),
    $queryRaw: vi.fn(),
    user: { findMany: vi.fn() },
    contactSync: { findUnique: vi.fn(), findMany: vi.fn(), upsert: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    contactSyncCandidate: { createMany: vi.fn(), deleteMany: vi.fn() },
    contactMatch: { createMany: vi.fn(), deleteMany: vi.fn() },
    friendship: { findMany: vi.fn() },
    friendshipInvite: { findMany: vi.fn() },
    inviteCooldown: { findMany: vi.fn() },
    subscription: { findMany: vi.fn() },
  };
});

const mocks = vi.hoisted(function mockDependencies() {
  return {
    getSession: vi.fn(),
    consumeRateLimit: vi.fn(),
    pepper: "test-contact-pepper-xxxxxxxxxxxxxxxx",
  };
});

vi.mock("server-only", function mockServerOnly() { return {}; });
vi.mock("@/db/client", function mockDbClient() { return { prisma: db }; });
vi.mock("@/lib/auth", function mockAuth() { return { auth: { api: { getSession: mocks.getSession } } }; });
vi.mock("@/lib/env", function mockEnv() {
  return { getEnv: () => ({ CONTACT_MATCH_PEPPER: mocks.pepper }) };
});
vi.mock("@/lib/rate-limit", function mockRateLimit() {
  return { consumeRateLimit: mocks.consumeRateLimit };
});

const first = "+12025550101";
const second = "+12025550102";
const scannerId = "scanner";
const path = "https://gift.example/api/v1/contacts/match";
const oldVersion = "1bb45bae-be1b-4533-89a6-6b59bab074bd";

function request(body: ContactMatchBody) {
  return new Request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function start(batchCount: number, version: string | null = null): Promise<string> {
  const response = await POST(request({ operation: "start", version, batchCount }));
  expect(response.status).toBe(200);
  return (await response.json()).data.scanId;
}

function batch(scanId: string, batchIndex: number, phones: string[]) {
  return POST(request({ operation: "batch", scanId, batchIndex, phones }));
}

function commit(scanId: string) {
  return POST(request({ operation: "commit", scanId }));
}

function clear(version?: string | null) {
  return DELETE(new Request(path, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ version }),
  }));
}

function hmac(phone: string) {
  return createHmac("sha256", mocks.pepper).update(phone).digest("hex");
}

function watchLogs() {
  const logged = vi.fn();
  for (const level of ["log", "info", "warn", "error", "debug", "trace"] as const) {
    vi.spyOn(console, level).mockImplementation(logged);
  }
  return logged;
}

type Sync = {
  version: string;
  lastCommittedId: string | null;
  batchCount: number | null;
  nextBatch: number;
  expiresAt: Date | null;
};
let sync: Sync | null;

beforeEach(function prepareMocks() {
  vi.resetAllMocks();
  sync = null;
  mocks.getSession.mockResolvedValue({ user: { id: scannerId } });
  mocks.consumeRateLimit.mockResolvedValue({ allowed: true });
  db.$transaction.mockImplementation(async function transact(run) { return run(db); });
  db.contactSync.findMany.mockResolvedValue([]);
  db.contactSync.findUnique.mockImplementation(async function findSync() { return sync; });
  db.contactSync.upsert.mockImplementation(async function writeSync({ update }) { sync = update; });
  db.contactSync.update.mockImplementation(async function advance() {
    if (sync !== null) sync = { ...sync, nextBatch: sync.nextBatch + 1 };
  });
  db.user.findMany.mockResolvedValue([]);
  db.friendship.findMany.mockResolvedValue([]);
  db.friendshipInvite.findMany.mockResolvedValue([]);
  db.inviteCooldown.findMany.mockResolvedValue([]);
  db.subscription.findMany.mockResolvedValue([]);
});

afterEach(function restoreConsole() {
  vi.restoreAllMocks();
});

describe("AD-15 (12) — атомарная сверка, приватность и Block", function contactSync() {
  it("два пакета публикуются вместе, карточки показывают дружбу и подписку", async function match() {
    const log = watchLogs();
    const scanId = await start(2);
    db.user.findMany.mockResolvedValueOnce([{ id: "friend" }]);
    db.user.findMany.mockResolvedValueOnce([{ id: "subscribed" }]);

    expect(await (await batch(scanId, 0, [first, first])).json()).toEqual({ ok: true, data: { accepted: true } });
    expect((await commit(scanId)).status).toBe(409);
    expect(db.contactMatch.deleteMany).not.toHaveBeenCalled();
    expect(db.contactMatch.createMany).not.toHaveBeenCalled();
    expect((await batch(scanId, 1, [second])).status).toBe(200);
    expect(db.user.findMany).toHaveBeenNthCalledWith(1, {
      where: {
        id: { not: scannerId },
        phoneHmac: { in: [hmac(first)] },
        blocksMade: { none: { blockedId: scannerId } },
        blocksReceived: { none: { blockerId: scannerId } },
      },
      select: { id: true },
    });
    expect(db.contactSyncCandidate.createMany.mock.calls).toEqual([
      [{ data: [{ scannerId, foundUserId: "friend" }], skipDuplicates: true }],
      [{ data: [{ scannerId, foundUserId: "subscribed" }], skipDuplicates: true }],
    ]);

    db.user.findMany.mockResolvedValueOnce([
      { id: "friend", name: "Лена", nick: "lena" },
      { id: "subscribed", name: "Маша", nick: "masha" },
    ]);
    db.friendship.findMany.mockResolvedValue([{ userLowId: "friend", userHighId: scannerId }]);
    db.subscription.findMany.mockResolvedValue([{ targetId: "subscribed" }]);
    const response = await commit(scanId);
    expect(await response.json()).toEqual({
      ok: true,
      data: { users: [
        { displayName: "Лена", nick: "lena", relationship: "FRIENDS", subscribed: false },
        { displayName: "Маша", nick: "masha", relationship: "NONE", subscribed: true },
      ] },
    });
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(db.user.findMany).toHaveBeenNthCalledWith(3, {
      where: {
        id: { not: scannerId },
        blocksMade: { none: { blockedId: scannerId } },
        blocksReceived: { none: { blockerId: scannerId } },
        contactSyncCandidates: { some: { scannerId } },
      },
      select: { id: true, nick: true, name: true },
      orderBy: { nickNormalized: "asc" },
    });
    expect(db.contactMatch.createMany).toHaveBeenCalledExactlyOnceWith({
      data: [{ scannerId, foundUserId: "friend" }, { scannerId, foundUserId: "subscribed" }],
    });
    const writes = JSON.stringify([
      db.$executeRaw.mock.calls,
      db.contactSync.upsert.mock.calls,
      db.contactSync.update.mock.calls,
      db.contactSyncCandidate.createMany.mock.calls,
      db.contactSyncCandidate.deleteMany.mock.calls,
      db.contactMatch.createMany.mock.calls,
      db.contactMatch.deleteMany.mock.calls,
      mocks.consumeRateLimit.mock.calls,
    ]);
    for (const phone of [first, second]) {
      expect(writes).not.toContain(phone);
      expect(writes).not.toContain(hmac(phone));
      expect(JSON.stringify(db.user.findMany.mock.calls)).not.toContain(phone);
    }
    expect(log).not.toHaveBeenCalled();
  });

  it("отклоняет старый start, пакет и commit после DELETE или нового start", async function verifyStale() {
    expect(await (await GET(new Request(path))).json()).toEqual({ ok: true, data: { version: null } });
    const previous = await start(1);
    expect((await batch(previous, 0, [first])).status).toBe(200);
    expect((await POST(request({ operation: "start", version: null, batchCount: 1 }))).status).toBe(409);
    const current = await start(1, previous);
    expect((await batch(previous, 0, [first])).status).toBe(409);
    expect((await commit(previous)).status).toBe(409);
    expect((await batch(current, 0, [second])).status).toBe(200);
    expect(await (await clear(current)).json()).toEqual({ ok: true, data: { users: [] } });
    expect((await POST(request({ operation: "start", version: current, batchCount: 1 }))).status).toBe(409);
    expect((await batch(current, 0, [first])).status).toBe(409);
    expect((await commit(current)).status).toBe(409);
    expect(db.contactMatch.deleteMany).toHaveBeenCalledExactlyOnceWith({ where: { scannerId } });
    expect(db.contactMatch.createMany).not.toHaveBeenCalled();
  });

  it("запоздавший DELETE не удаляет более свежую опубликованную сверку", async function skipStaleClear() {
    expect((await clear()).status).toBe(400);
    const scanId = await start(0);
    expect((await commit(scanId)).status).toBe(200);
    expect((await clear(scanId)).status).toBe(409);
    expect((await POST(request({ operation: "start", version: scanId, batchCount: 0 }))).status).toBe(409);
    expect(db.contactMatch.deleteMany).toHaveBeenCalledExactlyOnceWith({ where: { scannerId } });
  });

  it("при повторе commit читает текущие карточки без записи до следующего start или DELETE", async function replay() {
    const scanId = await start(0);
    expect((await commit(scanId)).status).toBe(200);
    expect(await (await commit(scanId)).json()).toEqual({ ok: true, data: { users: [] } });
    expect(db.user.findMany).toHaveBeenLastCalledWith({
      where: expect.objectContaining({
        blocksMade: { none: { blockedId: scannerId } },
        blocksReceived: { none: { blockerId: scannerId } },
        contactMatchesReceived: { some: { scannerId } },
      }),
      select: { id: true, nick: true, name: true },
      orderBy: { nickNormalized: "asc" },
    });
    const response = await GET(new Request(path));
    const { data: { version } } = await response.json();
    await start(0, version);
    expect((await commit(scanId)).status).toBe(409);
    expect(db.contactMatch.deleteMany).toHaveBeenCalledExactlyOnceWith({ where: { scannerId } });
  });

  it("сверка с истёкшим сроком не меняет опубликованный набор", async function expireScan() {
    const scanId = await start(1);
    expect((await batch(scanId, 0, [first])).status).toBe(200);
    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 16 * 60 * 1000);
    expect((await commit(scanId)).status).toBe(409);
    expect(db.contactMatch.deleteMany).not.toHaveBeenCalled();
    expect(db.contactMatch.createMany).not.toHaveBeenCalled();
  });

  it("очистка проверяет срок под блокировкой и сохраняет версии и опубликованные совпадения", async function prune() {
    const scanId = await start(1);
    const expiredScanner = "expired-scanner";
    db.contactSyncCandidate.deleteMany.mockClear();
    db.contactSync.upsert.mockClear();
    db.contactSync.findMany.mockResolvedValueOnce([{ scannerId: expiredScanner }, { scannerId: "busy-scanner" }]);
    db.$queryRaw.mockResolvedValueOnce([{ acquired: true }]).mockResolvedValueOnce([{ acquired: false }]);

    expect(await (await GET(new Request(path))).json()).toEqual({ ok: true, data: { version: scanId } });
    expect(db.contactSync.findMany).toHaveBeenCalledExactlyOnceWith({
      where: { expiresAt: { lte: expect.any(Date) } },
      orderBy: { expiresAt: "asc" },
      select: { scannerId: true },
      take: 4,
    });
    expect(db.contactSyncCandidate.deleteMany).toHaveBeenCalledExactlyOnceWith({
      where: { scannerId: expiredScanner, sync: { expiresAt: { lte: expect.any(Date) } } },
    });
    expect(db.contactSync.updateMany).toHaveBeenCalledExactlyOnceWith({
      where: { scannerId: expiredScanner, expiresAt: { lte: expect.any(Date) } },
      data: { batchCount: null, nextBatch: 0, expiresAt: null },
    });
    expect(db.contactSync.upsert).not.toHaveBeenCalled();
    expect(db.contactMatch.deleteMany).not.toHaveBeenCalled();
  });

  it("отклоняет переставленные пакеты, допускает безопасный повтор и заменяет пустой книгой", async function order() {
    const scanId = await start(2);
    expect((await batch(scanId, 1, [second])).status).toBe(409);
    expect((await batch(scanId, 0, [first])).status).toBe(200);
    expect((await batch(scanId, 0, [second])).status).toBe(200);
    expect(db.user.findMany).toHaveBeenCalledTimes(1);
    expect(db.contactSync.update).toHaveBeenCalledTimes(1);
    expect((await commit(scanId)).status).toBe(409);
    const empty = await start(0, scanId);
    expect(await (await commit(empty)).json()).toEqual({ ok: true, data: { users: [] } });
    expect(db.contactMatch.deleteMany).toHaveBeenCalledExactlyOnceWith({ where: { scannerId } });
    expect(db.contactMatch.createMany).not.toHaveBeenCalled();
  });

  it("при падении чтения не пишет результат и скрывает исключение с номером и HMAC", async function failSafely() {
    const log = watchLogs();
    const scanId = await start(1);
    db.user.findMany.mockRejectedValue(new Error(`Fixture error with ${first} and ${hmac(first)}`));
    const response = await batch(scanId, 0, [first]);
    expect(response.status).toBe(500);
    expect(await response.text()).toBe("");
    expect(log).toHaveBeenCalledExactlyOnceWith("Contact API operation failed", "match");
    expect(db.contactSyncCandidate.createMany).not.toHaveBeenCalled();
    expect(db.contactSync.update).not.toHaveBeenCalled();
    expect(db.contactMatch.deleteMany).not.toHaveBeenCalled();
  });

  it("ограничивает начало и пакеты отдельно, защищает вход и размер запроса", async function refuse() {
    const invalid = await batch(oldVersion, 0, ["+1 202 555 0101"]);
    expect(invalid.status).toBe(400);
    expect(await invalid.text()).not.toContain("555 0101");
    expect((await batch(oldVersion, 0, Array<string>(MAX_CONTACT_PHONES_PER_BATCH + 1).fill("+123"))).status).toBe(400);
    expect((await batch(oldVersion, 0, [`+${"1".repeat(32 * 1024)}`])).status).toBe(413);
    mocks.consumeRateLimit.mockResolvedValue({ allowed: false, retryAfterSeconds: 30 });
    for (const response of [
      await POST(request({ operation: "start", version: null, batchCount: 1 })),
      await batch(oldVersion, 0, [first]),
    ]) {
      expect(response.status).toBe(429);
      expect(response.headers.get("Retry-After")).toBe("30");
    }
    expect(mocks.consumeRateLimit.mock.calls).toEqual([
      ["contacts:match-start:scanner", { max: 4, windowSeconds: 3600 }],
      ["contacts:match-batch:scanner", { max: 32, windowSeconds: 3600 }],
    ]);
    mocks.getSession.mockResolvedValue(null);
    expect((await batch(oldVersion, 0, [first])).status).toBe(401);
    expect((await GET(new Request(path))).status).toBe(401);
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});
