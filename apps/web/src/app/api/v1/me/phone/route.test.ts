import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(function prepareMocks() {
  return {
    numbers: new Map<string, string | null>(),
    getSession: vi.fn(),
    consumeRateLimit: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
    deleteMany: vi.fn(),
    transaction: vi.fn(),
  };
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession: mocks.getSession } } }));
vi.mock("@/lib/env", () => ({ getEnv: () => ({ CONTACT_MATCH_PEPPER: "fixture-contact-pepper-xxxxxxxxxx" }) }));
vi.mock("@/lib/rate-limit", () => ({ consumeRateLimit: mocks.consumeRateLimit }));
vi.mock("@/db/client", () => ({
  prisma: {
    $transaction: mocks.transaction,
    user: { findUnique: mocks.findUnique },
  },
}));

import { GET, PATCH } from "./route";

function request(session?: string, phoneE164?: string | null) {
  const headers = new Headers();
  if (session) headers.set("Authorization", `Bearer ${session}`);
  if (phoneE164 !== undefined) headers.set("Content-Type", "application/json");
  return new Request("https://gift.example/api/v1/me/phone", {
    headers,
    method: phoneE164 === undefined ? "GET" : "PATCH",
    body: phoneE164 === undefined ? undefined : JSON.stringify({ phoneE164 }),
  });
}

beforeEach(function prepareOwners() {
  vi.resetAllMocks();
  mocks.numbers.clear();
  mocks.numbers.set("alpha", null);
  mocks.numbers.set("beta", "+12025550102");
  mocks.getSession.mockImplementation(async function session({ headers }: { headers: Headers }) {
    const id = headers.get("Authorization")?.replace("Bearer ", "");
    return id && mocks.numbers.has(id) ? { user: { id } } : null;
  });
  mocks.consumeRateLimit.mockResolvedValue({ allowed: true });
  mocks.findUnique.mockImplementation(async function find({ where }: { where: { id: string } }) {
    return { phoneE164: mocks.numbers.get(where.id), phoneHmac: null };
  });
  mocks.update.mockImplementation(async function update(args: {
    where: { id: string }; data: { phoneE164: string | null };
  }) {
    mocks.numbers.set(args.where.id, args.data.phoneE164);
  });
  mocks.transaction.mockImplementation(async function transact(run) {
    return run({
      $executeRaw: vi.fn(),
      user: { findUnique: mocks.findUnique, update: mocks.update },
      contactSyncCandidate: { deleteMany: vi.fn() },
      contactMatch: { deleteMany: mocks.deleteMany },
    });
  });
});

describe("/api/v1/me/phone", function ownPhone() {
  it("читает и меняет только номер владельца текущей сессии, а null очищает пару", async function independentOwners() {
    expect(await (await GET(request("alpha"))).json()).toEqual({ ok: true, data: { phoneE164: null } });
    expect(await (await GET(request("beta"))).json()).toEqual({ ok: true, data: { phoneE164: "+12025550102" } });
    expect(await (await PATCH(request("alpha", "+12025550101"))).json()).toEqual({
      ok: true, data: { phoneE164: "+12025550101" },
    });
    expect(mocks.update).toHaveBeenLastCalledWith({
      where: { id: "alpha" },
      data: { phoneE164: "+12025550101", phoneHmac: expect.stringMatching(/^[0-9a-f]{64}$/) },
      select: { id: true },
    });
    expect(await (await PATCH(request("alpha", null))).json()).toEqual({ ok: true, data: { phoneE164: null } });
    expect(mocks.update).toHaveBeenLastCalledWith({
      where: { id: "alpha" }, data: { phoneE164: null, phoneHmac: null }, select: { id: true },
    });
    expect(mocks.deleteMany).toHaveBeenLastCalledWith({ where: { foundUserId: "alpha" } });
    expect(mocks.numbers.get("beta")).toBe("+12025550102");
  });

  it("GET и PATCH без сессии отвечают 401 до доступа к номерам", async function denyAnonymous() {
    expect((await GET(request())).status).toBe(401);
    expect((await PATCH(request(undefined, null))).status).toBe(401);
    expect(mocks.findUnique).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
