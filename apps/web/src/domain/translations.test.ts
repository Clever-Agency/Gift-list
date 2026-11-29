// AD-31 (CLE-157, D-82): the one fallback chain of editorial text and tag
// captions — request language → DEFAULT_LOCALE → any stored translation.
import { describe, expect, it } from "vitest";
import { hasBaseTranslation, pickLocalized } from "./translations";

describe("pickLocalized", () => {
  it("answers the row of the requested language first", () => {
    const rows = [
      { locale: "ru", title: "Для рыбалки" },
      { locale: "en", title: "Fishing" },
    ];

    expect(pickLocalized(rows, "en")?.title).toBe("Fishing");
    expect(pickLocalized(rows, "ru")?.title).toBe("Для рыбалки");
  });

  it("falls back to the default language", () => {
    const rows = [
      { locale: "ru", title: "Для рыбалки" },
      { locale: "de", title: "Zum Angeln" },
    ];

    expect(pickLocalized(rows, "en")?.title).toBe("Для рыбалки");
  });

  it("prefers a supported language over an unknown one", () => {
    const rows = [
      { locale: "de", title: "Zum Angeln" },
      { locale: "ru", title: "Для рыбалки" },
    ];

    expect(pickLocalized(rows, "en")?.title).toBe("Для рыбалки");
  });

  it("orders unknown languages in code units, not insertion order", () => {
    const rows = [
      { locale: "fr", title: "Pour la pêche" },
      { locale: "de", title: "Zum Angeln" },
    ];

    expect(pickLocalized(rows, "en")?.title).toBe("Zum Angeln");
    expect(pickLocalized([...rows].reverse(), "en")?.title).toBe("Zum Angeln");
  });

  it("answers null when the entity has no translation at all", () => {
    expect(pickLocalized([], "ru")).toBeNull();
  });
});

describe("hasBaseTranslation", () => {
  it("requires the default language, not just any row", () => {
    expect(hasBaseTranslation([{ locale: "ru" }])).toBe(true);
    expect(hasBaseTranslation([{ locale: "de" }, { locale: "en" }])).toBe(false);
    expect(hasBaseTranslation([])).toBe(false);
  });
});
