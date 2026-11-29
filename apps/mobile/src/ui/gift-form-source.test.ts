import { describe, expect, it } from "vitest";
import {
  giftFormPrefill,
  newGiftSourcePath,
  parseGiftFormSource,
  type GiftFormSourceFields,
} from "@/ui/gift-form-source";

const emptySource: GiftFormSourceFields = {
  title: "Термос",
  description: "Держит тепло сутки",
  linkUrl: "https://shop.example/termos",
  priceAmount: 2500,
  priceCurrency: "EUR",
  tags: [],
};

function source(overrides: Partial<GiftFormSourceFields>): GiftFormSourceFields {
  return { ...emptySource, ...overrides };
}

describe("источник предзаполнения ?from=", () => {
  it("идея подборки и желание разбираются по виду", () => {
    expect(parseGiftFormSource("collection-item:i1")).toEqual({
      kind: "collection-item",
      id: "i1",
    });
    expect(parseGiftFormSource("gift:g1")).toEqual({ kind: "gift", id: "g1" });
  });

  it("пустое, неизвестное и лишнее — не источник", () => {
    expect(parseGiftFormSource(undefined)).toBeNull();
    expect(parseGiftFormSource("")).toBeNull();
    expect(parseGiftFormSource("gift:")).toBeNull();
    expect(parseGiftFormSource("concept:1")).toBeNull();
    expect(parseGiftFormSource("gift:g1:extra")).toBeNull();
  });

  it("адрес возврата после входа сохраняет источник и подборку", () => {
    expect(newGiftSourcePath(undefined, undefined)).toBe("/gifts/new");
    expect(newGiftSourcePath("gift:g1", undefined)).toBe(
      "/gifts/new?from=gift%3Ag1",
    );
    expect(newGiftSourcePath("collection-item:i1", "c1")).toBe(
      "/gifts/new?from=collection-item%3Ai1&collectionId=c1",
    );
  });

  it("адрес возврата сохраняет токен публичного списка", () => {
    expect(newGiftSourcePath("gift:g1", undefined, "tok_1")).toBe(
      "/gifts/new?from=gift%3Ag1&listToken=tok_1",
    );
    // The token belongs to a public link list; a collection idea never gets one.
    expect(newGiftSourcePath("collection-item:i1", "c1", undefined)).toBe(
      "/gifts/new?from=collection-item%3Ai1&collectionId=c1",
    );
  });
});

describe("предзаполнение формы из источника", () => {
  it("берёт название, описание, ссылку, цену с валютой и теги", () => {
    const prefill = giftFormPrefill(
      source({
        tags: [
          { catalogId: "tag_dream", label: "мечта" },
          { catalogId: null, label: "своё" },
        ],
      }),
    );

    expect(prefill.tagsTrimmed).toBe(false);
    expect(prefill.initialValues).toEqual({
      title: "Термос",
      description: "Держит тепло сутки",
      link: "https://shop.example/termos",
      priceAmount: 2500,
      priceCurrency: "EUR",
      tags: [
        { catalogId: "tag_dream", label: "мечта" },
        { text: "своё" },
      ],
    });
  });

  it("источник без цены, описания и ссылки оставляет эти поля пустыми", () => {
    const prefill = giftFormPrefill(
      source({
        description: null,
        linkUrl: null,
        priceAmount: null,
        priceCurrency: null,
      }),
    );

    expect(prefill.initialValues.description).toBeNull();
    expect(prefill.initialValues.link).toBeNull();
    expect(prefill.initialValues.priceAmount).toBeNull();
    expect(prefill.initialValues.priceCurrency).toBeNull();
    expect(prefill.initialValues.tags).toEqual([]);
  });

  it("оставляет пять тегов и отбрасывает остальные с пометкой", () => {
    const prefill = giftFormPrefill(
      source({
        tags: [
          { catalogId: "tag_1", label: "один" },
          { catalogId: "tag_2", label: "два" },
          { catalogId: null, label: "три" },
          { catalogId: "tag_4", label: "четыре" },
          { catalogId: "tag_5", label: "пять" },
          { catalogId: "tag_6", label: "шесть" },
        ],
      }),
    );

    expect(prefill.tagsTrimmed).toBe(true);
    expect(prefill.initialValues.tags).toEqual([
      { catalogId: "tag_1", label: "один" },
      { catalogId: "tag_2", label: "два" },
      { text: "три" },
      { catalogId: "tag_4", label: "четыре" },
      { catalogId: "tag_5", label: "пять" },
    ]);
  });

  it("свой тег длиннее 20 знаков не переносится, остальные остаются", () => {
    const prefill = giftFormPrefill(
      source({
        tags: [
          { catalogId: null, label: "Этот свой тег заметно длиннее лимита" },
          { catalogId: null, label: "короткий" },
        ],
      }),
    );

    expect(prefill.tagsTrimmed).toBe(true);
    expect(prefill.initialValues.tags).toEqual([{ text: "короткий" }]);
  });

  it("длинная подпись фиксированного тега не считается нарушением", () => {
    const prefill = giftFormPrefill(
      source({
        tags: [{ catalogId: "tag_old", label: "очень длинная старая подпись каталога" }],
      }),
    );

    expect(prefill.tagsTrimmed).toBe(false);
    expect(prefill.initialValues.tags).toEqual([
      { catalogId: "tag_old", label: "очень длинная старая подпись каталога" },
    ]);
  });
});
