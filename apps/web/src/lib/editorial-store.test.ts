// CLE-143 (Story 10.1, AD-22): the editorial store — admin CRUD, publication and
// the two app reads, on mocked Prisma.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const {
  transaction,
  executeRaw,
  collectionFindMany,
  collectionFindUnique,
  collectionFindFirst,
  collectionCreate,
  collectionUpdateMany,
  collectionUpdate,
  collectionDeleteMany,
  itemFindFirst,
  itemFindMany,
  itemCreate,
  itemUpdateMany,
  itemDeleteMany,
  itemCount,
  collectionTranslationsFindMany,
  collectionTranslationsUpsert,
  collectionTranslationsDeleteMany,
  itemTranslationsFindMany,
  itemTranslationsUpsert,
  itemTranslationsDeleteMany,
} = vi.hoisted(() => ({
  transaction: vi.fn(),
  executeRaw: vi.fn(),
  collectionFindMany: vi.fn(),
  collectionFindUnique: vi.fn(),
  collectionFindFirst: vi.fn(),
  collectionCreate: vi.fn(),
  collectionUpdateMany: vi.fn(),
  collectionUpdate: vi.fn(),
  collectionDeleteMany: vi.fn(),
  itemFindFirst: vi.fn(),
  itemFindMany: vi.fn(),
  itemCreate: vi.fn(),
  itemUpdateMany: vi.fn(),
  itemDeleteMany: vi.fn(),
  itemCount: vi.fn(),
  collectionTranslationsFindMany: vi.fn(),
  collectionTranslationsUpsert: vi.fn(),
  collectionTranslationsDeleteMany: vi.fn(),
  itemTranslationsFindMany: vi.fn(),
  itemTranslationsUpsert: vi.fn(),
  itemTranslationsDeleteMany: vi.fn(),
}));

const tx = {
  $executeRaw: executeRaw,
  editorialCollection: {
    findUnique: collectionFindUnique,
    update: collectionUpdate,
    updateMany: collectionUpdateMany,
  },
  editorialCollectionTranslation: {
    findMany: collectionTranslationsFindMany,
    upsert: collectionTranslationsUpsert,
    deleteMany: collectionTranslationsDeleteMany,
  },
  editorialItem: {
    findFirst: itemFindFirst,
    findMany: itemFindMany,
    create: itemCreate,
    updateMany: itemUpdateMany,
    count: itemCount,
  },
  editorialItemTranslation: {
    findMany: itemTranslationsFindMany,
    upsert: itemTranslationsUpsert,
    deleteMany: itemTranslationsDeleteMany,
  },
};

vi.mock("@/db/client", () => ({
  prisma: {
    $transaction: transaction,
    editorialCollection: {
      findMany: collectionFindMany,
      findUnique: collectionFindUnique,
      findFirst: collectionFindFirst,
      create: collectionCreate,
      updateMany: collectionUpdateMany,
      deleteMany: collectionDeleteMany,
    },
    editorialItem: {
      findFirst: itemFindFirst,
      findMany: itemFindMany,
      create: itemCreate,
      updateMany: itemUpdateMany,
      deleteMany: itemDeleteMany,
      count: itemCount,
    },
  },
}));

import {
  createEditorialItem,
  getPublishedEditorialCollection,
  getPublishedEditorialItem,
  listEditorialCollectionsForAdmin,
  listPublishedEditorialCollections,
  publishEditorialCollection,
  reorderEditorialItems,
  unpublishEditorialCollection,
  updateEditorialCollection,
} from "./editorial-store";

const NOW = new Date("2026-11-28T00:00:00.000Z");

const ideaRows = [
  {
    id: "i1",
    title: "Термос",
    description: null,
    linkUrl: null,
    imageUrl: null,
    position: 0,
    translations: [{ locale: "ru", title: "Термос", description: null }],
  },
  {
    id: "i2",
    title: "Спиннинг",
    description: null,
    linkUrl: "https://example.com/spinning",
    imageUrl: null,
    position: 1,
    translations: [{ locale: "ru", title: "Спиннинг", description: null }],
  },
];

const publishedRow = {
  id: "c1",
  title: "Для рыбалки",
  description: null,
  coverImageUrl: null,
  publishedAt: new Date("2026-11-01T00:00:00.000Z"),
  updatedAt: new Date("2026-11-02T00:00:00.000Z"),
  translations: [{ locale: "ru", title: "Для рыбалки", description: null }],
  _count: { items: 2 },
  items: ideaRows,
};

beforeEach(() => {
  for (const mock of [
    transaction,
    executeRaw,
    collectionFindMany,
    collectionFindUnique,
    collectionFindFirst,
    collectionCreate,
    collectionUpdateMany,
    collectionUpdate,
    collectionDeleteMany,
    itemFindFirst,
    itemFindMany,
    itemCreate,
    itemUpdateMany,
    itemDeleteMany,
    itemCount,
    collectionTranslationsFindMany,
    collectionTranslationsUpsert,
    collectionTranslationsDeleteMany,
    itemTranslationsFindMany,
    itemTranslationsUpsert,
    itemTranslationsDeleteMany,
  ]) {
    mock.mockReset();
  }

  transaction.mockImplementation(
    async function runInTransaction(work: (client: typeof tx) => Promise<unknown>) {
      return work(tx);
    },
  );
  executeRaw.mockResolvedValue(0);
  collectionFindMany.mockResolvedValue([]);
  collectionFindUnique.mockResolvedValue(null);
  collectionFindFirst.mockResolvedValue(null);
  collectionUpdateMany.mockResolvedValue({ count: 1 });
  collectionDeleteMany.mockResolvedValue({ count: 1 });
  itemFindFirst.mockResolvedValue(null);
  itemFindMany.mockResolvedValue([]);
  itemCreate.mockResolvedValue({ id: "i9" });
  itemUpdateMany.mockResolvedValue({ count: 1 });
  itemDeleteMany.mockResolvedValue({ count: 1 });
  itemCount.mockResolvedValue(0);
  collectionTranslationsFindMany.mockResolvedValue([]);
  collectionTranslationsUpsert.mockResolvedValue({});
  collectionTranslationsDeleteMany.mockResolvedValue({ count: 0 });
  itemTranslationsFindMany.mockResolvedValue([]);
  itemTranslationsUpsert.mockResolvedValue({});
  itemTranslationsDeleteMany.mockResolvedValue({ count: 0 });
});

describe("admin list (Story 10.1)", () => {
  it("maps the item count and keeps the publication state", async () => {
    collectionFindMany.mockResolvedValue([publishedRow]);

    await expect(listEditorialCollectionsForAdmin()).resolves.toEqual([
      {
        id: "c1",
        title: "Для рыбалки",
        description: null,
        coverImageUrl: null,
        itemCount: 2,
        publishedAt: "2026-11-01T00:00:00.000Z",
        updatedAt: "2026-11-02T00:00:00.000Z",
        translationStates: [{ locale: "ru", state: "translated" }],
      },
    ]);
    expect(collectionFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({ _count: { select: { items: true } } }),
      }),
    );
  });
});

describe("publishing (Story 10.1)", () => {
  it("refuses an empty collection and does not write the stamp", async () => {
    collectionFindUnique.mockResolvedValue({ id: "c1", translations: [], items: [] });

    await expect(publishEditorialCollection("c1")).resolves.toEqual({
      ok: false,
      reason: "empty",
    });
    expect(collectionUpdate).not.toHaveBeenCalled();
  });

  it("stamps a translated non-empty collection and answers its row", async () => {
    collectionFindUnique.mockResolvedValue({
      id: "c1",
      translations: [{ locale: "ru" }],
      items: [{ translations: [{ locale: "ru" }] }],
    });
    collectionUpdate.mockResolvedValue(publishedRow);

    const result = await publishEditorialCollection("c1");

    expect(result).toEqual({
      ok: true,
      data: {
        id: "c1",
        title: "Для рыбалки",
        description: null,
        coverImageUrl: null,
        itemCount: 2,
        publishedAt: "2026-11-01T00:00:00.000Z",
        updatedAt: "2026-11-02T00:00:00.000Z",
        translationStates: [{ locale: "ru", state: "translated" }],
      },
    });
    const update = collectionUpdate.mock.calls[0]?.[0] as {
      data: { publishedAt: Date };
    };
    expect(update.data.publishedAt).toBeInstanceOf(Date);
  });

  it("answers a missing collection as not found", async () => {
    collectionFindUnique.mockResolvedValue(null);

    await expect(publishEditorialCollection("c1")).resolves.toEqual({
      ok: false,
      reason: "not-found",
    });
  });

  it("refuses a collection without a main-language text and does not write the stamp", async () => {
    collectionFindUnique.mockResolvedValue({
      id: "c1",
      translations: [{ locale: "de" }],
      items: [{ translations: [{ locale: "ru" }] }],
    });

    await expect(publishEditorialCollection("c1")).resolves.toEqual({
      ok: false,
      reason: "untranslated",
    });
    expect(collectionUpdate).not.toHaveBeenCalled();
  });

  it("refuses a collection with an untranslated idea", async () => {
    collectionFindUnique.mockResolvedValue({
      id: "c1",
      translations: [{ locale: "ru" }],
      items: [{ translations: [{ locale: "ru" }] }, { translations: [{ locale: "de" }] }],
    });

    await expect(publishEditorialCollection("c1")).resolves.toEqual({
      ok: false,
      reason: "untranslated",
    });
    expect(collectionUpdate).not.toHaveBeenCalled();
  });

  it("clears the stamp on unpublish", async () => {
    collectionFindUnique.mockResolvedValue({ ...publishedRow, publishedAt: null });

    const result = await unpublishEditorialCollection("c1");

    expect(collectionUpdateMany).toHaveBeenCalledWith({
      where: { id: "c1" },
      data: { publishedAt: null },
    });
    expect(result?.publishedAt).toBeNull();
  });

  it("answers an unknown collection on unpublish with null", async () => {
    collectionUpdateMany.mockResolvedValue({ count: 0 });

    await expect(unpublishEditorialCollection("c1")).resolves.toBeNull();
  });
});

describe("editing (Story 10.1, Story 10.3)", () => {
  it("clears an absent description and cover and writes the base language", async () => {
    collectionFindUnique.mockResolvedValue({ ...publishedRow, items: [] });
    collectionUpdateMany.mockResolvedValue({ count: 1 });

    await updateEditorialCollection("c1", {
      translations: [{ locale: "ru", title: "Для рыбалки" }],
    });

    expect(collectionUpdateMany).toHaveBeenCalledWith({
      where: { id: "c1" },
      data: { title: "Для рыбалки", description: null, coverImageUrl: null },
    });
    expect(collectionTranslationsFindMany).toHaveBeenCalledWith({
      where: { collectionId: "c1" },
      select: { locale: true, title: true, description: true },
    });
    expect(collectionTranslationsUpsert).toHaveBeenCalledWith({
      where: { collectionId_locale: { collectionId: "c1", locale: "ru" } },
      create: { collectionId: "c1", locale: "ru", title: "Для рыбалки", description: null },
      update: { title: "Для рыбалки", description: null },
    });
  });

  it("leaves an unchanged language untouched, so its stamp survives", async () => {
    collectionFindUnique.mockResolvedValue({ ...publishedRow, items: [] });
    collectionTranslationsFindMany.mockResolvedValue([
      { locale: "ru", title: "Для рыбалки", description: null },
    ]);

    await updateEditorialCollection("c1", {
      translations: [{ locale: "ru", title: "Для рыбалки" }],
    });

    expect(collectionTranslationsUpsert).not.toHaveBeenCalled();
    expect(collectionTranslationsDeleteMany).not.toHaveBeenCalled();
  });

  it("answers a foreign collection as not found and writes no translation", async () => {
    collectionUpdateMany.mockResolvedValue({ count: 0 });

    await expect(
      updateEditorialCollection("c9", {
        translations: [{ locale: "ru", title: "Чужая" }],
      }),
    ).resolves.toBeNull();
    expect(collectionTranslationsUpsert).not.toHaveBeenCalled();
  });
});

describe("idea order (Story 10.1)", () => {
  it("appends a new idea after the stored last position", async () => {
    collectionFindUnique.mockResolvedValue(publishedRow);
    itemFindFirst.mockResolvedValue({ position: 4 });

    await createEditorialItem("c1", { translations: [{ locale: "ru", title: "Фонарь" }] });

    const create = itemCreate.mock.calls[0]?.[0] as {
      data: { position: number; collectionId: string; title: string };
    };
    expect(create.data).toMatchObject({ collectionId: "c1", title: "Фонарь", position: 5 });
  });

  it("marks the collection as changed when an idea is added", async () => {
    collectionFindUnique.mockResolvedValue(publishedRow);

    await createEditorialItem("c1", { translations: [{ locale: "ru", title: "Фонарь" }] });

    expect(collectionUpdateMany).toHaveBeenCalledWith({
      where: { id: "c1" },
      data: { updatedAt: expect.any(Date) },
    });
  });

  it("puts the first idea at position 0", async () => {
    collectionFindUnique.mockResolvedValue({ ...publishedRow, items: [] });
    itemFindFirst.mockResolvedValue(null);

    await createEditorialItem("c1", { translations: [{ locale: "ru", title: "Фонарь" }] });

    const create = itemCreate.mock.calls[0]?.[0] as { data: { position: number } };
    expect(create.data.position).toBe(0);
  });

  it("does not add an idea to a missing collection", async () => {
    collectionFindUnique.mockResolvedValue(null);

    await expect(createEditorialItem("c9", { translations: [{ locale: "ru", title: "Фонарь" }] })).resolves.toBeNull();
    expect(itemCreate).not.toHaveBeenCalled();
  });

  it("writes the requested order as 0..n-1", async () => {
    collectionFindUnique.mockResolvedValue(publishedRow);
    itemFindMany.mockResolvedValue([{ id: "i1" }, { id: "i2" }]);

    const result = await reorderEditorialItems("c1", ["i2", "i1"]);

    expect(result.ok).toBe(true);
    const writes = itemUpdateMany.mock.calls.map(function toArg(call) {
      return call[0] as { where: { id: string }; data: { position: number } };
    });
    expect(writes).toEqual([
      { where: { id: "i2", collectionId: "c1" }, data: { position: 0 } },
      { where: { id: "i1", collectionId: "c1" }, data: { position: 1 } },
    ]);
  });

  it("refuses an order that is not exactly the stored set", async () => {
    collectionFindUnique.mockResolvedValue(publishedRow);
    itemFindMany.mockResolvedValue([{ id: "i1" }, { id: "i2" }]);

    await expect(reorderEditorialItems("c1", ["i1"])).resolves.toEqual({
      ok: false,
      reason: "order",
    });
    expect(itemUpdateMany).not.toHaveBeenCalled();
  });

  it("answers a missing collection on reorder as not found", async () => {
    collectionFindUnique.mockResolvedValue(null);

    await expect(reorderEditorialItems("c9", ["i1"])).resolves.toEqual({
      ok: false,
      reason: "not-found",
    });
  });
});

describe("app reads (Story 10.1)", () => {
  it("lists only published collections, newest publication first", async () => {
    collectionFindMany.mockResolvedValue([publishedRow]);

    await expect(listPublishedEditorialCollections("ru", NOW)).resolves.toEqual([
      {
        id: "c1",
        title: "Для рыбалки",
        description: null,
        coverImageUrl: null,
        itemCount: 2,
      },
    ]);
    expect(collectionFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { publishedAt: { not: null, lte: NOW } },
        orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
      }),
    );
  });

  it("leaves a collection without a main-language text out of the list", async () => {
    collectionFindMany.mockResolvedValue([
      { ...publishedRow, translations: [{ locale: "de", title: "Zum Angeln", description: null }] },
    ]);

    await expect(listPublishedEditorialCollections("ru", NOW)).resolves.toEqual([]);
  });

  it("leaves a collection with an untranslated idea out of the list", async () => {
    collectionFindMany.mockResolvedValue([
      {
        ...publishedRow,
        items: [
          { id: "i1", translations: [{ locale: "ru" }] },
          { id: "i2", translations: [{ locale: "de" }] },
        ],
      },
    ]);

    await expect(listPublishedEditorialCollections("ru", NOW)).resolves.toEqual([]);
  });

  it("asks for one published collection", async () => {
    collectionFindFirst.mockResolvedValue(publishedRow);

    const detail = await getPublishedEditorialCollection("c1", "ru", NOW);

    expect(detail?.items.map((row) => row.id)).toEqual(["i1", "i2"]);
    expect(detail?.items[0]).not.toHaveProperty("position");
    expect(collectionFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "c1", publishedAt: { not: null, lte: NOW } },
      }),
    );
  });

  it("answers a draft with null even if a query returned it", async () => {
    collectionFindFirst.mockResolvedValue({ ...publishedRow, publishedAt: null });

    await expect(getPublishedEditorialCollection("c1", "ru", NOW)).resolves.toBeNull();
  });

  it("answers a missing collection with null", async () => {
    collectionFindFirst.mockResolvedValue(null);

    await expect(getPublishedEditorialCollection("c9", "ru", NOW)).resolves.toBeNull();
  });

  it("reads one idea with the publication stamp of its collection (Story 3.6)", async () => {
    itemFindFirst.mockResolvedValue({
      ...ideaRows[0],
      collection: {
        publishedAt: new Date("2026-11-01T00:00:00.000Z"),
        translations: [{ locale: "ru" }],
        items: [{ translations: [{ locale: "ru" }] }],
      },
    });

    await expect(getPublishedEditorialItem("c1", "i1", "ru", NOW)).resolves.toEqual({
      id: "i1",
      collectionId: "c1",
      title: "Термос",
      description: null,
      linkUrl: null,
      imageUrl: null,
      priceAmount: null,
      priceCurrency: null,
      tags: [],
    });
    expect(itemFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "i1", collectionId: "c1" } }),
    );
  });

  it("answers a draft collection or an unknown idea with null", async () => {
    itemFindFirst.mockResolvedValue({
      ...ideaRows[0],
      collection: {
        publishedAt: null,
        translations: [{ locale: "ru" }],
        items: [{ translations: [{ locale: "ru" }] }],
      },
    });
    await expect(getPublishedEditorialItem("c1", "i1", "ru", NOW)).resolves.toBeNull();

    itemFindFirst.mockResolvedValue(null);
    await expect(getPublishedEditorialItem("c1", "i9", "ru", NOW)).resolves.toBeNull();
  });
});
