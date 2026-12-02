import "server-only";

import { createHmac, randomUUID } from "node:crypto";
import {
  MAX_CONTACT_PHONES_PER_BATCH,
  userSearchDataSchema,
  type ActionResult,
  type ContactMatchBatchAccepted,
  type ContactMatchStarted,
  type ContactMatchVersion,
  type MyPhone,
  type UserSearchCard,
  type UserSearchData,
} from "@gift-list/contracts";
import { prisma } from "@/db/client";
import { Prisma } from "@/db/generated/client";
import { getEnv } from "@/lib/env";
import { readProfileRelations } from "@/lib/relationships";

export const contactUnauthenticated = {
  ok: false,
  code: "UNAUTHENTICATED",
  message: "Authentication required",
} as const;

function phoneHashPepper(): string {
  const pepper = getEnv().CONTACT_MATCH_PEPPER;
  if (!pepper || pepper.length < 32) throw new Error("Contact matching is not configured");
  return pepper;
}

function hashPhone(phone: string, pepper: string): string {
  return createHmac("sha256", pepper).update(phone).digest("hex");
}

export async function readMyPhone(userId: string): Promise<ActionResult<MyPhone>> {
  const row = await prisma.user.findUnique({ where: { id: userId }, select: { phoneE164: true } });
  return row === null ? contactUnauthenticated : { ok: true, data: { phoneE164: row.phoneE164 } };
}

// Тот же ключ использует триггер Block. Смена номера и Block отзывают
// опубликованные и промежуточные совпадения между записями пакетов.
const phoneDirectoryLock = "contact-matching:phone-directory";
const freshReadAfterLock = { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted };
const scanLifetimeMs = 15 * 60 * 1000;
const expiredScansPerRead = 4;
const staleScan = { ok: false, code: "CONFLICT", message: "Contact scan is out of date" } as const;
const batchAccepted = { ok: true, data: { accepted: true } } as const;

export async function saveMyPhone(
  userId: string,
  phoneE164: string | null,
): Promise<ActionResult<MyPhone>> {
  const phoneHmac = phoneE164 === null ? null : hashPhone(phoneE164, phoneHashPepper());
  try {
    return await prisma.$transaction(async function savePhone(tx): Promise<ActionResult<MyPhone>> {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${phoneDirectoryLock}, 0))`;
      const current = await tx.user.findUnique({
        where: { id: userId },
        select: { phoneE164: true, phoneHmac: true },
      });
      if (current === null) return contactUnauthenticated;
      if (current.phoneE164 !== phoneE164 || current.phoneHmac !== phoneHmac) {
        await tx.user.update({
          where: { id: userId },
          data: { phoneE164, phoneHmac },
          select: { id: true },
        });
        await tx.contactSyncCandidate.deleteMany({ where: { foundUserId: userId } });
        await tx.contactMatch.deleteMany({ where: { foundUserId: userId } });
      }
      return { ok: true, data: { phoneE164 } };
    }, freshReadAfterLock);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false, code: "CONFLICT", message: "Phone is unavailable", field: "phoneE164" };
    }
    throw error;
  }
}

function withScannerLock<T>(
  scannerId: string,
  run: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async function lockScanner(tx) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${scannerLockKey(scannerId)}, 0))`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(hashtextextended(${phoneDirectoryLock}, 0))`;
    return run(tx);
  }, freshReadAfterLock);
}

function scannerLockKey(scannerId: string): string {
  return `contact-matching:scanner:${scannerId}`;
}

function readSync(tx: Pick<Prisma.TransactionClient, "contactSync">, scannerId: string) {
  return tx.contactSync.findUnique({
    where: { scannerId },
    select: { version: true, lastCommittedId: true, batchCount: true, nextBatch: true, expiresAt: true },
  });
}

async function pruneExpiredCandidates(tx: Prisma.TransactionClient): Promise<void> {
  const expiresAt = { lte: new Date() };
  const expired = await tx.contactSync.findMany({
    where: { expiresAt },
    orderBy: { expiresAt: "asc" },
    select: { scannerId: true },
    take: expiredScansPerRead,
  });
  if (expired.length === 0) return;

  await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(hashtextextended(${phoneDirectoryLock}, 0))`;
  for (const { scannerId } of expired) {
    // Не ждём активную операцию другого аккаунта. После блокировки проверяем
    // срок снова, поскольку после выборки на аккаунте могла начаться новая сверка.
    const [lock] = await tx.$queryRaw<{ acquired: boolean }[]>`
      SELECT pg_try_advisory_xact_lock(hashtextextended(${scannerLockKey(scannerId)}, 0)) AS acquired
    `;
    if (lock?.acquired) {
      await tx.contactSyncCandidate.deleteMany({ where: { scannerId, sync: { expiresAt } } });
      await tx.contactSync.updateMany({
        where: { scannerId, expiresAt },
        data: { batchCount: null, nextBatch: 0, expiresAt: null },
      });
    }
  }
}

export async function readContactMatchVersion(scannerId: string): Promise<ActionResult<ContactMatchVersion>> {
  return prisma.$transaction(async function readVersion(tx) {
    await pruneExpiredCandidates(tx);
    const sync = await readSync(tx, scannerId);
    return { ok: true, data: { version: sync?.version ?? null } };
  }, freshReadAfterLock);
}

export async function startContactMatch(
  scannerId: string,
  version: string | null,
  batchCount: number,
): Promise<ActionResult<ContactMatchStarted>> {
  return withScannerLock(scannerId, async function start(tx) {
    const current = await readSync(tx, scannerId);
    if ((current?.version ?? null) !== version) return staleScan;

    const scanId = randomUUID();
    const fields = {
      version: scanId,
      lastCommittedId: null,
      batchCount,
      nextBatch: 0,
      expiresAt: new Date(Date.now() + scanLifetimeMs),
    };
    await tx.contactSync.upsert({
      where: { scannerId },
      create: { scannerId, ...fields },
      update: fields,
    });
    await tx.contactSyncCandidate.deleteMany({ where: { scannerId } });
    return { ok: true, data: { scanId } };
  });
}

function isActiveScan(
  sync: Awaited<ReturnType<typeof readSync>>,
  scanId: string,
): sync is NonNullable<typeof sync> & { batchCount: number; expiresAt: Date } {
  return sync !== null && sync.version === scanId && sync.batchCount !== null
    && sync.expiresAt !== null && sync.expiresAt.getTime() > Date.now();
}

function unblockedContactFilter(scannerId: string): Prisma.UserWhereInput {
  return {
    id: { not: scannerId },
    blocksMade: { none: { blockedId: scannerId } },
    blocksReceived: { none: { blockerId: scannerId } },
  };
}

export async function addContactMatchBatch(
  scannerId: string,
  scanId: string,
  batchIndex: number,
  phones: readonly string[],
): Promise<ActionResult<ContactMatchBatchAccepted>> {
  return withScannerLock(scannerId, async function addBatch(tx) {
    const sync = await readSync(tx, scannerId);
    if (!isActiveScan(sync, scanId) || batchIndex >= sync.batchCount || batchIndex > sync.nextBatch) {
      return staleScan;
    }
    if (batchIndex < sync.nextBatch) return batchAccepted;

    const pepper = phoneHashPepper();
    const hashes = [...new Set(phones)].map((phone) => hashPhone(phone, pepper));
    const matches = await tx.user.findMany({
      where: {
        ...unblockedContactFilter(scannerId),
        phoneHmac: { in: hashes },
      },
      select: { id: true },
    });
    if (matches.length > 0) {
      await tx.contactSyncCandidate.createMany({
        data: matches.map((row) => ({ scannerId, foundUserId: row.id })),
        skipDuplicates: true,
      });
    }
    await tx.contactSync.update({ where: { scannerId }, data: { nextBatch: { increment: 1 } } });
    return batchAccepted;
  });
}

async function finishScan(tx: Prisma.TransactionClient, scannerId: string, lastCommittedId: string | null): Promise<void> {
  const fields = { version: randomUUID(), lastCommittedId, batchCount: null, nextBatch: 0, expiresAt: null };
  await tx.contactSync.upsert({
    where: { scannerId },
    create: { scannerId, ...fields },
    update: fields,
  });
  await tx.contactSyncCandidate.deleteMany({ where: { scannerId } });
}

function readMatches(tx: Prisma.TransactionClient, scannerId: string, relation: Prisma.UserWhereInput) {
  return tx.user.findMany({
    where: { ...unblockedContactFilter(scannerId), ...relation },
    select: { id: true, nick: true, name: true },
    orderBy: { nickNormalized: "asc" },
  });
}

async function matchCards(
  tx: Prisma.TransactionClient,
  scannerId: string,
  matches: Awaited<ReturnType<typeof readMatches>>,
): Promise<ActionResult<UserSearchData>> {
  const users: UserSearchCard[] = [];
  for (let offset = 0; offset < matches.length; offset += MAX_CONTACT_PHONES_PER_BATCH) {
    const batch = matches.slice(offset, offset + MAX_CONTACT_PHONES_PER_BATCH);
    const relations = await readProfileRelations(scannerId, batch.map((row) => row.id), tx);
    for (const row of batch) {
      users.push({
        displayName: row.name,
        nick: row.nick,
        ...(relations.get(row.id) ?? { relationship: "NONE", subscribed: false }),
      });
    }
  }
  return { ok: true, data: userSearchDataSchema.parse({ users }) };
}

export async function commitContactMatch(
  scannerId: string,
  scanId: string,
): Promise<ActionResult<UserSearchData>> {
  return withScannerLock(scannerId, async function commit(tx) {
    const sync = await readSync(tx, scannerId);
    if (sync?.lastCommittedId === scanId) {
      const current = await readMatches(tx, scannerId, { contactMatchesReceived: { some: { scannerId } } });
      return matchCards(tx, scannerId, current);
    }
    if (!isActiveScan(sync, scanId) || sync.nextBatch !== sync.batchCount) return staleScan;

    const matches = await readMatches(tx, scannerId, { contactSyncCandidates: { some: { scannerId } } });
    await tx.contactMatch.deleteMany({ where: { scannerId } });

    for (let offset = 0; offset < matches.length; offset += MAX_CONTACT_PHONES_PER_BATCH) {
      const batch = matches.slice(offset, offset + MAX_CONTACT_PHONES_PER_BATCH);
      await tx.contactMatch.createMany({
        data: batch.map((row) => ({ scannerId, foundUserId: row.id })),
      });
    }
    await finishScan(tx, scannerId, scanId);
    return matchCards(tx, scannerId, matches);
  });
}

export async function clearContactMatches(
  scannerId: string,
  version: string | null,
): Promise<ActionResult<UserSearchData>> {
  return withScannerLock(scannerId, async function clear(tx) {
    const current = await readSync(tx, scannerId);
    if ((current?.version ?? null) !== version) return staleScan;

    await finishScan(tx, scannerId, null);
    await tx.contactMatch.deleteMany({ where: { scannerId } });
    return { ok: true, data: { users: [] } };
  });
}
