// CLE-143 (Story 10.1, AD-22): publication, order and the two answers of an
// editorial collection.
import { describe, expect, it } from "vitest";
import {
  canPublishCollection,
  isCollectionPublished,
  isCollectionTranslated,
  nextItemPosition,
  orderedItemIds,
  toAdminDetail,
  toCollectionDetail,
  visibleCollectionDetail,
  visibleItemDetail,
  type EditorialCollectionStored,
  type EditorialItemStored,
  type EditorialItemWithPublication,
} from "./editorial";

function idea(overrides: Partial<EditorialItemStored> = {}): EditorialItemStored {
  return {
    id: "i1",
    title: "РўРµСЂРјРѕСЃ",
    description: null,
    linkUrl: null,
    imageUrl: null,
    position: 0,
    translations: [{ locale: "ru", title: "РўРµСЂРјРѕСЃ", description: null }],
    ...overrides,
  };
}

function collection(
  overrides: Partial<EditorialCollectionStored> = {},
): EditorialCollectionStored {
  return {
    id: "c1",
    title: "Р”Р»СЏ СЂС‹Р±Р°Р»РєРё",
    description: null,
    coverImageUrl: null,
    publishedAt: new Date("2026-11-01T00:00:00.000Z"),
    updatedAt: new Date("2026-11-02T00:00:00.000Z"),
    translations: [{ locale: "ru", title: "Р”Р»СЏ СЂС‹Р±Р°Р»РєРё", description: null }],
    items: [idea()],
    ...overrides,
  };
}

const NOW = new Date("2026-11-28T00:00:00.000Z");

describe("publication (Story 10.1)", () => {
  it("treats a draft as unpublished", () => {
    expect(isCollectionPublished(null, NOW)).toBe(false);
    expect(visibleCollectionDetail(collection({ publishedAt: null }), NOW)).toBeNull();
  });

  it("treats a future publication as unpublished until its moment", () => {
    const future = new Date("2027-01-01T00:00:00.000Z");
    expect(isCollectionPublished(future, NOW)).toBe(false);
    expect(visibleCollectionDetail(collection({ publishedAt: future }), NOW)).toBeNull();
  });

  it("shows a collection published before now", () => {
    expect(isCollectionPublished(new Date("2026-11-01T00:00:00.000Z"), NOW)).toBe(true);
    expect(visibleCollectionDetail(collection(), NOW)).not.toBeNull();
  });

  it("refuses to publish an empty collection", () => {
    expect(canPublishCollection(0)).toBe(false);
    expect(canPublishCollection(1)).toBe(true);
  });
});

describe("item order (Story 10.1)", () => {
  it("puts a new idea after the last stored one", () => {
    expect(nextItemPosition([])).toBe(0);
    expect(nextItemPosition([{ position: 0 }, { position: 1 }])).toBe(2);
    expect(nextItemPosition([{ position: 0 }, { position: 5 }])).toBe(6);
  });

  it("accepts a reorder of exactly the stored set", () => {
    expect(orderedItemIds(["i1", "i2", "i3"], ["i3", "i1", "i2"])).toEqual([
      "i3",
      "i1",
      "i2",
    ]);
  });

  it("refuses a missing, unknown or repeated id", () => {
    expect(orderedItemIds(["i1", "i2"], ["i1"])).toBeNull();
    expect(orderedItemIds(["i1", "i2"], ["i1", "i9"])).toBeNull();
    expect(orderedItemIds(["i1", "i2"], ["i1", "i1"])).toBeNull();
    expect(orderedItemIds(["i1", "i1"], ["i1", "i1"])).toBeNull();
  });
});

describe("answers", () => {
  it("keeps the ideas in the stored order", () => {
    const detail = toCollectionDetail(
      collection({
        items: [idea({ id: "i1", position: 0 }), idea({ id: "i2", position: 1 })],
      }),
      "ru",
    );
    expect(detail.items.map((row) => row.id)).toEqual(["i1", "i2"]);
    expect(detail.itemCount).toBe(2);
  });

  it("does not send the position to the app", () => {
    const detail = toCollectionDetail(collection(), "ru");
    expect(detail.items[0]).not.toHaveProperty("position");
  });

  it("gives the admin panel the position and an ISO publication instant", () => {
    const detail = toAdminDetail(collection({ items: [idea({ position: 4 })] }));
    expect(detail.items[0]?.position).toBe(4);
    expect(detail.publishedAt).toBe("2026-11-01T00:00:00.000Z");
  });

  it("answers a draft with a null publication instant", () => {
    const detail = toAdminDetail(collection({ publishedAt: null }));
    expect(detail.publishedAt).toBeNull();
  });
});

describe("idea page (Story 3.6, D-75)", () => {
  function visible(
    overrides: Partial<EditorialItemWithPublication> = {},
  ): EditorialItemWithPublication {
    return {
      ...idea(),
      collectionId: "c1",
      publishedAt: new Date("2026-11-01T00:00:00.000Z"),
      collectionTranslated: true,
      ...overrides,
    };
  }

  it("answers the fields of an idea of a published collection", () => {
    expect(visibleItemDetail(visible(), NOW)).toEqual({
      id: "i1",
      collectionId: "c1",
      title: "РўРµСЂРјРѕСЃ",
      description: null,
      linkUrl: null,
      imageUrl: null,
      priceAmount: null,
      priceCurrency: null,
      tags: [],
    });
  });

  it("keeps the position and the publication stamp out of the answer", () => {
    const detail = visibleItemDetail(visible({ position: 4 }), NOW);
    expect(detail).not.toHaveProperty("position");
    expect(detail).not.toHaveProperty("publishedAt");
  });

  it("masks a draft, a future publication and an unknown idea as null", () => {
    expect(visibleItemDetail(visible({ publishedAt: null }), NOW)).toBeNull();
    expect(
      visibleItemDetail(visible({ publishedAt: new Date("2027-01-01T00:00:00.000Z") }), NOW),
    ).toBeNull();
  });
});

describe("translations (AD-31, CLE-157)", () => {
  it("shows the text of the request language", () => {
    const row = collection({
      translations: [
        { locale: "ru", title: "Р”Р»СЏ СЂС‹Р±Р°Р»РєРё", description: "РћСЃРЅРѕРІРЅРѕР№" },
        { locale: "en", title: "Fishing", description: "English" },
      ],
    });

    expect(visibleCollectionDetail(row, NOW, "en")?.title).toBe("Fishing");
    expect(visibleCollectionDetail(row, NOW, "en")?.description).toBe("English");
  });

  it("falls back to the default language when the request language is missing", () => {
    expect(visibleCollectionDetail(collection(), NOW, "en")?.title).toBe("Р”Р»СЏ СЂС‹Р±Р°Р»РєРё");
  });

  it("falls back to any stored translation when neither language exists", () => {
    const row = collection({
      translations: [{ locale: "de", title: "Zum Angeln", description: null }],
    });

    expect(toCollectionDetail(row, "en").title).toBe("Zum Angeln");
  });

  it("keeps a row without any translation readable from its legacy column", () => {
    expect(toCollectionDetail(collection({ translations: [] }), "ru").title).toBe("Р”Р»СЏ СЂС‹Р±Р°Р»РєРё");
  });

  it("refuses to publish a collection without its own main-language text", () => {
    const row = collection({
      translations: [{ locale: "de", title: "Zum Angeln", description: null }],
    });

    expect(isCollectionTranslated(row)).toBe(false);
    expect(visibleCollectionDetail(row, NOW)).toBeNull();
  });

  it("refuses to publish a collection with an untranslated idea", () => {
    const row = collection({
      items: [idea({ translations: [{ locale: "de", title: "Thermos", description: null }] })],
    });

    expect(isCollectionTranslated(row)).toBe(false);
    expect(visibleCollectionDetail(row, NOW)).toBeNull();
  });

  it("masks an idea without a main-language text on its own page", () => {
    const untranslatedIdea: EditorialItemWithPublication = {
      ...idea({ translations: [{ locale: "de", title: "Thermos", description: null }] }),
      collectionId: "c1",
      publishedAt: new Date("2026-11-01T00:00:00.000Z"),
      collectionTranslated: true,
    };

    expect(visibleItemDetail(untranslatedIdea, NOW)).toBeNull();
  });

  it("masks an idea whose collection has no main-language text", () => {
    const item: EditorialItemWithPublication = {
      ...idea(),
      collectionId: "c1",
      publishedAt: new Date("2026-11-01T00:00:00.000Z"),
      collectionTranslated: false,
    };

    expect(visibleItemDetail(item, NOW)).toBeNull();
  });

  it("resolves the admin text in the default language", () => {
    const row = collection({
      translations: [
        { locale: "ru", title: "Р”Р»СЏ СЂС‹Р±Р°Р»РєРё", description: "РћСЃРЅРѕРІРЅРѕР№" },
        { locale: "de", title: "Zum Angeln", description: "Deutsch" },
      ],
    });

    expect(toAdminDetail(row).title).toBe("Р”Р»СЏ СЂС‹Р±Р°Р»РєРё");
    expect(toAdminDetail(row).items[0]?.title).toBe("РўРµСЂРјРѕСЃ");
  });
});
