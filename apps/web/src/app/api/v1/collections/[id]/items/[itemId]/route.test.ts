import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { getCollectionItem } = vi.hoisted(() => ({ getCollectionItem: vi.fn() }));

vi.mock("@/actions/collections", () => ({ getCollectionItem }));

const item = {
  id: "i1",
  collectionId: "c1",
  title: "Термос",
  description: "Держит тепло сутки",
  linkUrl: "https://shop.example/termos",
  imageUrl: null,
  priceAmount: null,
  priceCurrency: null,
  tags: [],
};

const context = { params: Promise.resolve({ id: "c1", itemId: "i1" }) };

beforeEach(() => {
  getCollectionItem.mockReset();
});

describe("GET /api/v1/collections/[id]/items/[itemId]", () => {
  it("returns one idea of a published collection", async () => {
    getCollectionItem.mockResolvedValue({ ok: true, data: item });

    const { GET } = await import("./route");
    const res = await GET(
      new Request("http://x/api/v1/collections/c1/items/i1", { headers: { cookie: "a=b" } }),
      context,
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(await res.json()).toEqual({ ok: true, data: item });
    expect(getCollectionItem).toHaveBeenCalledWith(expect.any(Headers), "c1", "i1");
    const headers = getCollectionItem.mock.calls[0]?.[0] as Headers;
    expect(headers.get("cookie")).toBe("a=b");
  });

  it("answers a draft, a foreign idea or an unknown pair with one 404", async () => {
    getCollectionItem.mockResolvedValue({
      ok: false,
      code: "NOT_FOUND",
      message: "Not found",
    });

    const { GET } = await import("./route");
    const res = await GET(new Request("http://x/api/v1/collections/c1/items/i1"), context);

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ ok: false, code: "NOT_FOUND", message: "Not found" });
  });

  it("answers UNAUTHENTICATED with 401", async () => {
    getCollectionItem.mockResolvedValue({
      ok: false,
      code: "UNAUTHENTICATED",
      message: "Authentication required",
    });

    const { GET } = await import("./route");
    const res = await GET(new Request("http://x/api/v1/collections/c1/items/i1"), context);

    expect(res.status).toBe(401);
  });

  it.each(["POST", "PUT", "PATCH", "DELETE"] as const)(
    "%s is the closed NOT_FOUND envelope",
    async (method) => {
      const handlers = await import("./route");
      const handler = handlers[method] as unknown as (
        request: Request,
        options: typeof context,
      ) => Response | Promise<Response>;
      const res = await handler(
        new Request("http://x/api/v1/collections/c1/items/i1", { method }),
        context,
      );

      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ ok: false, code: "NOT_FOUND", message: "Not found" });
    },
  );
});
