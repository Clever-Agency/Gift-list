// CLE-157 (Story 10.3, AD-31): the language rules of the admin forms — which row
// is the source text, how its fill is marked and what one save actually writes.
import { describe, expect, it } from "vitest";
import {
  baseTranslation,
  planTranslationWrites,
  translationStatuses,
  type TranslationTextRow,
} from "./editorial";

const NOW = new Date("2026-11-28T12:00:00.000Z");
const EARLIER = new Date("2026-11-20T12:00:00.000Z");

function row(
  locale: string,
  title: string,
  updatedAt: Date | undefined = NOW,
  description: string | null = null,
): TranslationTextRow {
  return { locale, title, description, updatedAt };
}

describe("baseTranslation", () => {
  it("finds the main-language row with a title", () => {
    const base = baseTranslation([
      { locale: "ru", title: "  Для рыбалки ", description: null },
      { locale: "en", title: "Fishing", description: null },
    ]);

    expect(base?.locale).toBe("ru");
    expect(base?.title).toBe("  Для рыбалки ");
  });

  it("answers null without the main-language title", () => {
    expect(baseTranslation([])).toBeNull();
    expect(baseTranslation([{ locale: "ru", title: "   " }])).toBeNull();
    expect(baseTranslation([{ locale: "en", title: "Fishing" }])).toBeNull();
  });
});

describe("translationStatuses", () => {
  it("marks a language with a title as translated", () => {
    expect(translationStatuses([row("ru", "Для рыбалки")])).toEqual([
      { locale: "ru", state: "translated" },
    ]);
  });

  it("marks a missing or blank language as missing", () => {
    expect(translationStatuses([])).toEqual([{ locale: "ru", state: "missing" }]);
    expect(translationStatuses([row("ru", "   ")])).toEqual([{ locale: "ru", state: "missing" }]);
  });

  it("marks a translation older than the source text as outdated", () => {
    const states = translationStatuses(
      [row("ru", "Для рыбалки", NOW), row("en", "Fishing", EARLIER)],
      ["ru", "en"],
    );

    expect(states).toEqual([
      { locale: "ru", state: "translated" },
      { locale: "en", state: "outdated" },
    ]);
  });

  it("does not mark a translation newer than the source text", () => {
    const states = translationStatuses(
      [row("ru", "Для рыбалки", EARLIER), row("en", "Fishing", NOW)],
      ["ru", "en"],
    );

    expect(states[1]).toEqual({ locale: "en", state: "translated" });
  });

  it("does not mark a language without a stamp as outdated", () => {
    const states = translationStatuses(
      [row("ru", "Для рыбалки", NOW), row("en", "Fishing", undefined)],
      ["ru", "en"],
    );

    expect(states[1]).toEqual({ locale: "en", state: "translated" });
  });

  it("lists only the languages it is asked about, in order", () => {
    expect(translationStatuses([row("ru", "Для рыбалки")], ["en", "ru"]).map((s) => s.locale)).toEqual([
      "en",
      "ru",
    ]);
  });
});

describe("planTranslationWrites", () => {
  it("writes a new language", () => {
    expect(
      planTranslationWrites([], [{ locale: "ru", title: "  Для рыбалки ", description: null }]),
    ).toEqual({ upserts: [{ locale: "ru", title: "Для рыбалки", description: null }], deletes: [] });
  });

  it("leaves an unchanged language alone so its stamp survives", () => {
    expect(
      planTranslationWrites(
        [row("ru", "Для рыбалки", NOW)],
        [{ locale: "ru", title: "Для рыбалки", description: null }],
      ),
    ).toEqual({ upserts: [], deletes: [] });
  });

  it("writes a changed title and description", () => {
    expect(
      planTranslationWrites(
        [row("ru", "Для рыбалки", NOW)],
        [{ locale: "ru", title: "Для рыбалки и отдыха", description: "Лето" }],
      ),
    ).toEqual({
      upserts: [
        { locale: "ru", title: "Для рыбалки и отдыха", description: "Лето" },
      ],
      deletes: [],
    });
  });

  it("removes a language whose title was cleared", () => {
    expect(
      planTranslationWrites([row("ru", "Для рыбалки")], [{ locale: "ru", title: "  " }]),
    ).toEqual({ upserts: [], deletes: ["ru"] });
  });

  it("does not remove a language the form does not send", () => {
    expect(
      planTranslationWrites([row("ru", "Для рыбалки"), row("de", "Zum Angeln")], [
        { locale: "ru", title: "Для рыбалки" },
      ]),
    ).toEqual({ upserts: [], deletes: [] });
  });

  it("keeps the first of a repeated language", () => {
    expect(
      planTranslationWrites([], [
        { locale: "ru", title: "Первое" },
        { locale: "ru", title: "Второе" },
      ]),
    ).toEqual({ upserts: [{ locale: "ru", title: "Первое", description: null }], deletes: [] });
  });
});
