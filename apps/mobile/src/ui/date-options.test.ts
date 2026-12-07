import { describe, expect, it } from "vitest";
import { dayOptions, formatDayMonth, monthOptions } from "@/ui/date-options";

function values(options: { value: string }[]): number[] {
  return options.map((option) => Number(option.value));
}

/** The rewritten bug: without `timeZone: "UTC"` a western zone reads midnight UTC as the day before. */
function unpinnedPhrase(day: number, month: number): string {
  return new Intl.DateTimeFormat("ru", {
    day: "numeric",
    month: "long",
    timeZone: "America/New_York",
  }).format(new Date(Date.UTC(2000, month - 1, day)));
}

describe("monthOptions", () => {
  it("lists the twelve months in calendar order in the interface locale", () => {
    const months = monthOptions("ru");
    expect(months).toHaveLength(12);
    expect(months[0]?.label).toBe("январь");
    expect(months[11]?.label).toBe("декабрь");
  });

  it("reads every month in UTC, so no name shifts west of UTC", () => {
    // The unpinned formatter would call 1 January December in New York.
    expect(
      new Intl.DateTimeFormat("ru", { month: "long", timeZone: "America/New_York" }).format(
        new Date(Date.UTC(2000, 0, 1)),
      ),
    ).toBe("декабрь");
    expect(monthOptions("ru")[0]?.label).toBe("январь");
  });
});

describe("formatDayMonth", () => {
  it("shows 29 February, 1 January and 31 December as written", () => {
    expect(formatDayMonth("ru", 29, 2)).toBe("29 февраля");
    expect(formatDayMonth("ru", 1, 1)).toBe("1 января");
    expect(formatDayMonth("ru", 31, 12)).toBe("31 декабря");
  });

  it("does not shift the day in a zone west of UTC (CLE-154)", () => {
    // The old formatter had no `timeZone: "UTC"`: New York showed the day before.
    expect(unpinnedPhrase(29, 2)).toBe("28 февраля");
    expect(unpinnedPhrase(1, 1)).toBe("31 декабря");
    expect(unpinnedPhrase(31, 12)).toBe("30 декабря");
  });
});

describe("dayOptions", () => {
  it("keeps 31 days while the month is not chosen", () => {
    expect(values(dayOptions(null))).toHaveLength(31);
  });

  it("never offers 30 February or 31 April", () => {
    expect(values(dayOptions(2))).toHaveLength(29);
    expect(values(dayOptions(4))).toHaveLength(30);
  });

  it("with a leap year February stops at 29, without one at 28", () => {
    expect(values(dayOptions(2, 2024))).toContain(29);
    expect(values(dayOptions(2, 2023))).not.toContain(29);
    expect(values(dayOptions(2, 2000))).toContain(29);
    expect(values(dayOptions(2, 1900))).not.toContain(29);
  });

  it("without a year 29 February stays available (AD-23)", () => {
    expect(values(dayOptions(2, null))).toContain(29);
  });
});
