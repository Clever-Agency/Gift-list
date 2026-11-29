// CLE-143 / CLE-157 (Story 10.1, Story 10.3, AD-22, AD-31): editorial collection
// contract — the admin form bodies per language, the app answers, the fill states
// and the same caps as a wish.
import { describe, expect, it } from "vitest";
import {
  EDITORIAL_DESCRIPTION_MAX,
  EDITORIAL_LINK_URL_MAX,
  EDITORIAL_TITLE_MAX,
  ERROR_REASONS,
  GIFT_DESCRIPTION_MAX,
  GIFT_LINK_URL_MAX,
  GIFT_TITLE_MAX,
  TRANSLATION_STATES,
  editorialCollectionAdminDetailSchema,
  editorialCollectionAdminSummarySchema,
  editorialCollectionDetailSchema,
  editorialCollectionInputSchema,
  editorialCollectionListSchema,
  editorialCollectionSummarySchema,
  editorialItemDetailSchema,
  editorialItemInputSchema,
  editorialItemOrderSchema,
  editorialItemSchema,
  editorialTranslationsInputSchema,
  translationStatusSchema,
} from "./index";

describe("editorial caps (Story 10.1)", () => {
  it("reuses the wish caps instead of inventing its own", () => {
    expect(EDITORIAL_TITLE_MAX).toBe(GIFT_TITLE_MAX);
    expect(EDITORIAL_DESCRIPTION_MAX).toBe(GIFT_DESCRIPTION_MAX);
    expect(EDITORIAL_LINK_URL_MAX).toBe(GIFT_LINK_URL_MAX);
    expect(EDITORIAL_TITLE_MAX).toBe(120);
    expect(EDITORIAL_DESCRIPTION_MAX).toBe(2000);
    expect(EDITORIAL_LINK_URL_MAX).toBe(2048);
  });

  it("has a closed reason for publishing an empty collection", () => {
    expect(ERROR_REASONS).toContain("COLLECTION_EMPTY");
  });

  it("has a closed reason for publishing without the main-language text", () => {
    expect(ERROR_REASONS).toContain("COLLECTION_UNTRANSLATED");
  });
});

describe("translation states (Story 10.3, AD-31)", () => {
  it("has a closed set of fill states", () => {
    expect(TRANSLATION_STATES).toEqual(["translated", "missing", "outdated"]);
  });

  it("parses one language status and refuses a stray state", () => {
    expect(translationStatusSchema.parse({ locale: "ru", state: "translated" })).toEqual({
      locale: "ru",
      state: "translated",
    });
    expect(translationStatusSchema.safeParse({ locale: "ru", state: "done" }).success).toBe(false);
  });
});

describe("editorialTranslationsInputSchema", () => {
  it("trims the title and keeps an empty description as no value", () => {
    const input = editorialTranslationsInputSchema.parse([
      { locale: "ru", title: "  Для рыбалки  ", description: "" },
    ]);
    expect(input).toEqual([
      { locale: "ru", title: "Для рыбалки", description: null },
    ]);
  });

  it("refuses a save without a main-language title", () => {
    expect(editorialTranslationsInputSchema.safeParse([]).success).toBe(false);
    expect(
      editorialTranslationsInputSchema.safeParse([{ locale: "ru", title: "   " }]).success,
    ).toBe(false);
  });

  it("refuses a language twice and a language the app does not list", () => {
    expect(
      editorialTranslationsInputSchema.safeParse([
        { locale: "ru", title: "Идеи" },
        { locale: "ru", title: "Ещё идеи" },
      ]).success,
    ).toBe(false);
    expect(
      editorialTranslationsInputSchema.safeParse([{ locale: "en", title: "Ideas" }]).success,
    ).toBe(false);
  });

  it("refuses a title and a description over the wish caps", () => {
    expect(
      editorialTranslationsInputSchema.safeParse([
        { locale: "ru", title: "а".repeat(EDITORIAL_TITLE_MAX + 1) },
      ]).success,
    ).toBe(false);
    expect(
      editorialTranslationsInputSchema.safeParse([
        {
          locale: "ru",
          title: "Идеи",
          description: "а".repeat(EDITORIAL_DESCRIPTION_MAX + 1),
        },
      ]).success,
    ).toBe(false);
  });
});

describe("editorialCollectionInputSchema", () => {
  it("reads the text per language and keeps the optional cover empty", () => {
    const input = editorialCollectionInputSchema.parse({
      translations: [{ locale: "ru", title: "  Для рыбалки  " }],
    });
    expect(input).toEqual({
      coverImageUrl: undefined,
      translations: [{ locale: "ru", title: "Для рыбалки", description: undefined }],
    });
  });

  it("accepts only an http(s) cover URL", () => {
    const translations = [{ locale: "ru" as const, title: "Идеи" }];
    expect(
      editorialCollectionInputSchema.safeParse({
        translations,
        coverImageUrl: "https://cdn.example.com/cover.jpg",
      }).success,
    ).toBe(true);
    expect(
      editorialCollectionInputSchema.safeParse({
        translations,
        coverImageUrl: "http://cdn.example.com/cover.jpg",
      }).success,
    ).toBe(true);
    expect(
      editorialCollectionInputSchema.safeParse({
        translations,
        coverImageUrl: "ftp://example.com/a",
      }).success,
    ).toBe(false);
    expect(
      editorialCollectionInputSchema.safeParse({
        translations,
        coverImageUrl: "javascript:alert(1)",
      }).success,
    ).toBe(false);
  });

  it("treats an empty cover field as no image", () => {
    const input = editorialCollectionInputSchema.parse({
      translations: [{ locale: "ru", title: "Идеи" }],
      coverImageUrl: "",
    });
    expect(input.coverImageUrl).toBeNull();
  });

  it("does not accept the publication state from a client", () => {
    expect(
      editorialCollectionInputSchema.safeParse({
        translations: [{ locale: "ru", title: "Идеи" }],
        publishedAt: "2026-11-28T00:00:00.000Z",
      }).success,
    ).toBe(false);
  });
});

describe("editorialItemInputSchema", () => {
  const translations = [{ locale: "ru" as const, title: "Термос" }];

  it("accepts a title-only idea", () => {
    expect(editorialItemInputSchema.safeParse({ translations }).success).toBe(true);
  });

  it("refuses an idea without a main-language title", () => {
    expect(editorialItemInputSchema.safeParse({ translations: [] }).success).toBe(false);
  });

  it("refuses a link that is not an http(s) URL", () => {
    expect(
      editorialItemInputSchema.safeParse({ translations, linkUrl: "not a url" }).success,
    ).toBe(false);
    expect(
      editorialItemInputSchema.safeParse({
        translations,
        linkUrl: "https://example.com/termos",
      }).success,
    ).toBe(true);
  });

  it("refuses an image that is not an http(s) URL", () => {
    expect(
      editorialItemInputSchema.safeParse({
        translations,
        imageUrl: "data:image/png;base64,AA",
      }).success,
    ).toBe(false);
    expect(
      editorialItemInputSchema.safeParse({
        translations,
        imageUrl: "https://cdn.example.com/termos.jpg",
      }).success,
    ).toBe(true);
  });

  it("has no blogger field (Q-14)", () => {
    expect(
      editorialItemInputSchema.safeParse({ translations, blogger: "someone" }).success,
    ).toBe(false);
  });
});

describe("editorialItemOrderSchema", () => {
  it("requires at least one id", () => {
    expect(editorialItemOrderSchema.safeParse({ itemIds: [] }).success).toBe(false);
  });

  it("refuses a repeated id", () => {
    expect(editorialItemOrderSchema.safeParse({ itemIds: ["i1", "i1"] }).success).toBe(false);
  });

  it("accepts the full order", () => {
    expect(editorialItemOrderSchema.safeParse({ itemIds: ["i2", "i1"] }).success).toBe(true);
  });
});

const item = {
  id: "i1",
  title: "Термос",
  description: null,
  linkUrl: "https://example.com/termos",
  imageUrl: null,
};

const translation = {
  locale: "ru",
  title: "Для рыбалки",
  description: null,
  updatedAt: "2026-11-28T00:00:00.000Z",
};

const translated = [{ locale: "ru", state: "translated" as const }];

describe("app answers", () => {
  it("parses a summary without idea rows", () => {
    expect(
      editorialCollectionSummarySchema.parse({
        id: "c1",
        title: "Для рыбалки",
        description: null,
        coverImageUrl: null,
        itemCount: 3,
      }),
    ).toBeTruthy();
  });

  it("parses a detail with the ideas of the screen", () => {
    const detail = editorialCollectionDetailSchema.parse({
      id: "c1",
      title: "Для рыбалки",
      description: "Идеи для тех, кто любит воду",
      coverImageUrl: null,
      itemCount: 1,
      items: [item],
    });
    expect(detail.items).toHaveLength(1);
  });

  it("does not carry the admin position to the app", () => {
    expect(editorialItemSchema.safeParse({ ...item, position: 0 }).success).toBe(false);
  });

  it("does not carry the admin languages to the app", () => {
    expect(
      editorialItemSchema.safeParse({ ...item, translations: [translation] }).success,
    ).toBe(false);
  });

  it("parses the list answer and refuses a stray top-level key", () => {
    const summary = {
      id: "c1",
      title: "Для рыбалки",
      description: null,
      coverImageUrl: null,
      itemCount: 3,
    };
    expect(editorialCollectionListSchema.parse({ collections: [summary] }).collections).toHaveLength(
      1,
    );
    expect(editorialCollectionListSchema.safeParse({ collections: [], draft: summary }).success).toBe(
      false,
    );
  });
});

describe("editorialItemDetailSchema (Story 3.6)", () => {
  const detail = {
    id: "i1",
    collectionId: "c1",
    title: "Термос",
    description: "Держит тепло сутки",
    linkUrl: "https://example.com/termos",
    imageUrl: null,
    priceAmount: null,
    priceCurrency: null,
    tags: [],
  };

  it("parses the page of one idea", () => {
    expect(editorialItemDetailSchema.parse(detail)).toEqual(detail);
  });

  it("keeps a price and tags of the prefill source shape", () => {
    expect(
      editorialItemDetailSchema.parse({
        ...detail,
        priceAmount: 12_50,
        priceCurrency: "BYN",
        tags: [{ catalogId: "t1", label: "Дом" }, { catalogId: null, label: "чтение" }],
      }),
    ).toMatchObject({ priceAmount: 12_50, priceCurrency: "BYN" });
  });

  it("refuses the collection fields the viewer does not see", () => {
    expect(
      editorialItemDetailSchema.safeParse({ ...detail, coverImageUrl: "https://x/y.jpg" }).success,
    ).toBe(false);
    expect(editorialItemDetailSchema.safeParse({ ...detail, publishedAt: null }).success).toBe(
      false,
    );
    expect(editorialItemDetailSchema.safeParse({ ...detail, position: 0 }).success).toBe(false);
    expect(editorialItemDetailSchema.safeParse({ ...detail, items: [] }).success).toBe(false);
  });

  it("refuses a currency outside the list and a stray tag key", () => {
    expect(
      editorialItemDetailSchema.safeParse({
        ...detail,
        priceAmount: 100,
        priceCurrency: "GBP",
      }).success,
    ).toBe(false);
    expect(
      editorialItemDetailSchema.safeParse({
        ...detail,
        tags: [{ catalogId: null, label: "x", extra: 1 }],
      }).success,
    ).toBe(false);
  });
});

describe("admin answers", () => {
  it("parses a table row with the publication state and the fill of every language", () => {
    expect(
      editorialCollectionAdminSummarySchema.parse({
        id: "c1",
        title: "Для рыбалки",
        description: null,
        coverImageUrl: null,
        itemCount: 0,
        publishedAt: null,
        updatedAt: "2026-11-28T00:00:00.000Z",
        translationStates: translated,
      }).publishedAt,
    ).toBeNull();
  });

  it("requires the fill states of a row", () => {
    expect(
      editorialCollectionAdminSummarySchema.safeParse({
        id: "c1",
        title: "Для рыбалки",
        description: null,
        coverImageUrl: null,
        itemCount: 0,
        publishedAt: null,
        updatedAt: "2026-11-28T00:00:00.000Z",
      }).success,
    ).toBe(false);
  });

  it("keeps the position and the languages of an idea in the admin detail only", () => {
    const detail = editorialCollectionAdminDetailSchema.parse({
      id: "c1",
      title: "Для рыбалки",
      description: null,
      coverImageUrl: null,
      itemCount: 1,
      publishedAt: "2026-11-28T00:00:00.000Z",
      updatedAt: "2026-11-28T00:00:00.000Z",
      translations: [translation],
      translationStates: translated,
      items: [
        { ...item, position: 4, translations: [{ ...translation, title: "Термос" }], translationStates: translated },
      ],
    });
    expect(detail.items[0]?.position).toBe(4);
    expect(detail.items[0]?.translations[0]?.title).toBe("Термос");
    expect(detail.translations[0]?.locale).toBe("ru");
  });
});
