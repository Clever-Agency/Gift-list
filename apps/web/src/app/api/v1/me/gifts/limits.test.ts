import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const {
  getSession,
  findUnique,
  findMany,
  create,
  findFirst,
  txFindFirst,
  update,
  executeRaw,
  transaction,
  moderationFindMany,
  PrismaClientKnownRequestError,
} = vi.hoisted(() => {
  class PrismaClientKnownRequestError extends Error {
    code: string;

    constructor(message: string, { code }: { code: string }) {
      super(message);
      this.code = code;
    }
  }

  return {
    getSession: vi.fn(),
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    findFirst: vi.fn(),
    txFindFirst: vi.fn(),
    update: vi.fn(),
    executeRaw: vi.fn(),
    transaction: vi.fn(),
    moderationFindMany: vi.fn(),
    PrismaClientKnownRequestError,
  };
});

vi.mock("@/lib/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("@/db/client", () => ({
  prisma: {
    list: { findUnique, findMany },
    gift: { create, findFirst, update, findMany },
    $transaction: transaction,
  },
}));
vi.mock("@/db/generated/client", () => ({ Prisma: { PrismaClientKnownRequestError } }));

type Row = {
  id: string;
  title: string;
  description: string | null;
  priceAmount: number | null;
  priceCurrency: "USD" | "EUR" | "CNY" | "BYN" | "RUB" | null;
  linkUrl: string | null;
  visibility: "PUBLIC" | "FRIENDS" | "SECRET";
  quantity: "SINGLE" | "UNLIMITED";
  expiresOn: Date | null;
  archivedAt: Date | null;
  status: "OPEN" | "RESERVED" | "CLOSED";
  reservationPhase: "ACTIVE" | "AWAITING_GIVER" | "AWAITING_OWNER" | "GIVEN" | null;
  holderVisibleToOwner: boolean;
  reservedBy: { id: string; nick: string; name: string } | null;
  tags: { tagId: string | null; customText: string | null; tag: { slug: string; labels: unknown } | null }[];
};

function giftRow(overrides: Partial<Row> = {}): Row {
  return {
    id: "g1",
    title: "Книга",
    description: null,
    priceAmount: null,
    priceCurrency: null,
    linkUrl: null,
    visibility: "PUBLIC",
    quantity: "SINGLE",
    expiresOn: null,
    archivedAt: null,
    status: "OPEN",
    reservationPhase: null,
    holderVisibleToOwner: false,
    reservedBy: null,
    tags: [],
    ...overrides,
  };
}

function post(body: unknown) {
  return new Request("http://x/api/v1/me/gifts", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer t" },
    body: JSON.stringify(body),
  });
}

function patch(body: unknown) {
  return new Request("http://x/api/v1/me/gifts/g1", {
    method: "PATCH",
    headers: { "content-type": "application/json", authorization: "Bearer t" },
    body: JSON.stringify(body),
  });
}

function linkOfLength(length: number): string {
  const prefix = "https://example.com/";
  return `${prefix}${"a".repeat(length - prefix.length)}`;
}

function invalid(field: string) {
  return { ok: false, code: "VALIDATION", message: "Invalid input", field };
}

const context = { params: Promise.resolve({ id: "g1" }) };

beforeEach(() => {
  getSession.mockReset();
  findUnique.mockReset();
  findMany.mockReset();
  create.mockReset();
  findFirst.mockReset();
  txFindFirst.mockReset();
  update.mockReset();
  executeRaw.mockReset();
  transaction.mockReset();
  moderationFindMany.mockReset();
  getSession.mockResolvedValue({ user: { id: "u1" }, session: { token: "t" } });
  findUnique.mockResolvedValue({ id: "l1" });
  findMany.mockResolvedValue([]);
  findFirst.mockResolvedValue(null);
  txFindFirst.mockResolvedValue(giftRow());
  create.mockResolvedValue(giftRow());
  update.mockResolvedValue({ id: "g1" });
  executeRaw.mockResolvedValue(0);
  moderationFindMany.mockResolvedValue([]);
  transaction.mockImplementation(
    async function runTransaction(callback: (tx: unknown) => Promise<unknown>) {
      return callback({
        $executeRaw: executeRaw,
        gift: { create, findFirst: txFindFirst, update },
        customTagModeration: { findMany: moderationFindMany },
      });
    },
  );
});

/**
 * The server applies the gift caps itself (through `giftInputSchema` and
 * `giftUpdateSchema`), so a client that skips its own length check cannot store
 * more.
 */
describe("POST /api/v1/me/gifts caps", () => {
  it("stores a title of exactly 120 characters", async () => {
    const { POST } = await import("./route");
    const title = "я".repeat(120);
    const res = await POST(post({ title }));

    expect(res.status).toBe(201);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ title }) }),
    );
  });

  it("rejects a title of 121 characters with the field and writes nothing", async () => {
    const { POST } = await import("./route");
    const res = await POST(post({ title: "я".repeat(121) }));

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual(invalid("title"));
    expect(create).not.toHaveBeenCalled();
  });

  it("counts an emoji title as one code point, as the clients' textLength does", async () => {
    const { POST } = await import("./route");
    const emoji = "😀";
    expect(emoji.repeat(120).length).toBe(240);

    const atCap = await POST(post({ title: emoji.repeat(120) }));
    expect(atCap.status).toBe(201);

    const overCap = await POST(post({ title: emoji.repeat(121) }));
    expect(overCap.status).toBe(400);
    expect(await overCap.json()).toEqual(invalid("title"));
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("stores a description of exactly 2000 characters and rejects 2001", async () => {
    const { POST } = await import("./route");
    const atCap = await POST(post({ title: "Книга", description: "x".repeat(2000) }));
    expect(atCap.status).toBe(201);

    const overCap = await POST(post({ title: "Книга", description: "x".repeat(2001) }));
    expect(overCap.status).toBe(400);
    expect(await overCap.json()).toEqual(invalid("description"));
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("stores a link of exactly 2048 characters and rejects 2049", async () => {
    const { POST } = await import("./route");
    const atCap = await POST(post({ title: "Книга", linkUrl: linkOfLength(2048) }));
    expect(atCap.status).toBe(201);

    const overCap = await POST(post({ title: "Книга", linkUrl: linkOfLength(2049) }));
    expect(overCap.status).toBe(400);
    expect(await overCap.json()).toEqual(invalid("linkUrl"));
    expect(create).toHaveBeenCalledTimes(1);
  });
});

/**
 * The body ceiling of a gift mutation. D-66 caps a tag list at five and a custom
 * text at 20 code points, so a schema-valid body is well under the 32 KiB limit;
 * the limit still answers an honest 413 for an oversized body before the session
 * or the database, and the tag caps themselves answer VALIDATION.
 */
describe("POST /api/v1/me/gifts body ceiling", () => {
  const encoder = new TextEncoder();
  const emoji = "😀";

  function maxedGift() {
    return {
      title: emoji.repeat(120),
      description: emoji.repeat(2000),
      priceAmount: 2_147_483_647,
      priceCurrency: "USD",
      linkUrl: `https://e.co/${emoji.repeat(2035)}`,
      visibility: "PUBLIC",
      quantity: "SINGLE",
      tags: Array.from({ length: 5 }, function tag(_unused, index) {
        return { text: emoji.repeat(19) + String.fromCodePoint(0x1f600 + index) };
      }),
    };
  }

  it("accepts a maxed schema-valid body, which now stays below 32 KiB", async () => {
    const body = maxedGift();
    const bytes = encoder.encode(JSON.stringify(body)).length;
    expect(bytes).toBeLessThan(32 * 1024);

    const { POST } = await import("./route");
    const res = await POST(post(body));
    expect(res.status).toBe(201);
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("answers 413 for a body over the ceiling before the session or the DB", async () => {
    const oversized = { title: "Книга", description: emoji.repeat(9000) };
    expect(encoder.encode(JSON.stringify(oversized)).length).toBeGreaterThan(32 * 1024);

    const { POST } = await import("./route");
    const res = await POST(post(oversized));
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({
      ok: false,
      code: "VALIDATION",
      message: "Payload too large",
      reason: "PAYLOAD_TOO_LARGE",
    });
    expect(create).not.toHaveBeenCalled();
    expect(getSession).not.toHaveBeenCalled();
  });

  it("answers 400 for six tags, which the cap rejects before the ceiling", async () => {
    const { POST } = await import("./route");
    const res = await POST(
      post({
        title: "Книга",
        tags: ["а", "б", "в", "г", "д", "е"].map(function tag(text) {
          return { text };
        }),
      }),
    );

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual(invalid("tags"));
    expect(create).not.toHaveBeenCalled();
  });
});

describe("POST /api/v1/me/gifts tag limits (D-66)", () => {
  it("stores five tags", async () => {
    const { POST } = await import("./route");
    const tags = Array.from({ length: 5 }, function tag(_unused, index) {
      return { text: `тег-${index}` };
    });
    const res = await POST(post({ title: "Книга", tags }));

    expect(res.status).toBe(201);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tags: {
            create: tags.map(function row(tag) {
              return { customText: tag.text, aggregateEligible: false };
            }),
          },
        }),
      }),
    );
  });

  it("rejects a 21-character tag with the field `tags` and writes nothing", async () => {
    const { POST } = await import("./route");
    const res = await POST(post({ title: "Книга", tags: [{ text: "😀".repeat(21) }] }));

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual(invalid("tags.0.text"));
    expect(create).not.toHaveBeenCalled();
  });
});

describe("PATCH /api/v1/me/gifts/[id] with a stored value above a cap", () => {
  const storedOpen = {
    title: "Старая книга",
    description: null,
    linkUrl: null,
    priceAmount: null,
    priceCurrency: null,
    status: "OPEN",
    visibility: "PUBLIC",
    quantity: "SINGLE",
    archivedAt: null,
    reservedById: null,
    expiresOn: null,
    updatedAt: new Date("2026-11-01T00:00:00.000Z"),
    list: { owner: { timeZone: null } },
  };
  /** D-66: a wish saved before the limit may hold seven tags and a long text. */
  const legacyTags = Array.from({ length: 7 }, function tag(_unused, index) {
    return { tagId: null, customText: `старый-тег-${index}`, tag: null };
  });

  it("edits another field of a gift whose stored title is longer than the cap", async () => {
    // A row written before the cap (or outside the API) may hold any length;
    // the schema only sees the fields the body carries.
    txFindFirst
      .mockResolvedValueOnce(storedOpen)
      .mockResolvedValueOnce(giftRow({ title: "я".repeat(5000), visibility: "SECRET" }));

    const { PATCH } = await import("./[id]/route");
    const res = await PATCH(patch({ visibility: "SECRET" }), context);

    expect(res.status).toBe(200);
    expect(update).toHaveBeenCalledWith({
      where: { id: "g1", archivedAt: null, updatedAt: storedOpen.updatedAt },
      data: { visibility: "SECRET" },
      select: { id: true },
    });
    expect((await res.json()).data.title).toHaveLength(5000);
  });

  it("edits a gift whose stored tags are above the limit when the body has no tags", async () => {
    txFindFirst
      .mockResolvedValueOnce(storedOpen)
      .mockResolvedValueOnce(giftRow({ title: "Новая книга", tags: legacyTags }));

    const { PATCH } = await import("./[id]/route");
    const res = await PATCH(patch({ title: "Новая книга" }), context);

    expect(res.status).toBe(200);
    expect(update).toHaveBeenCalledWith({
      where: { id: "g1", archivedAt: null, updatedAt: storedOpen.updatedAt },
      data: { title: "Новая книга" },
      select: { id: true },
    });
    expect((await res.json()).data.tags).toHaveLength(7);
  });

  it("rejects a body with seven tags with the field `tags` and writes nothing", async () => {
    const { PATCH } = await import("./[id]/route");
    const res = await PATCH(
      patch({
        tags: legacyTags.map(function tag(row) {
          return { text: row.customText };
        }),
      }),
      context,
    );

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual(invalid("tags"));
    expect(transaction).not.toHaveBeenCalled();
  });
});
