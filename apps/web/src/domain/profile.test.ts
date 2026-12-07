import { describe, expect, it } from "vitest";
import { profileFieldsForWrite } from "./profile";

describe("profileFieldsForWrite (CLE-129/T8.1, D-58, AD-29)", () => {
  it("keeps only the keys the body carries", () => {
    expect(profileFieldsForWrite({})).toEqual({ ok: true, data: {} });
    expect(profileFieldsForWrite({ gender: "MALE" })).toEqual({
      ok: true,
      data: { gender: "MALE" },
    });
  });

  it("writes a real birthday pair and allows 29 February", () => {
    expect(profileFieldsForWrite({ birthDay: 29, birthMonth: 2 })).toEqual({
      ok: true,
      data: { birthDay: 29, birthMonth: 2 },
    });
    expect(profileFieldsForWrite({ birthDay: 31, birthMonth: 12 })).toEqual({
      ok: true,
      data: { birthDay: 31, birthMonth: 12 },
    });
  });

  it("refuses 30 February, 31 April and a day out of range on birthDay", () => {
    expect(profileFieldsForWrite({ birthDay: 30, birthMonth: 2 })).toEqual({
      ok: false,
      field: "birthDay",
    });
    expect(profileFieldsForWrite({ birthDay: 31, birthMonth: 4 })).toEqual({
      ok: false,
      field: "birthDay",
    });
    expect(profileFieldsForWrite({ birthDay: 32, birthMonth: 1 })).toEqual({
      ok: false,
      field: "birthDay",
    });
    expect(profileFieldsForWrite({ birthDay: 0, birthMonth: 1 })).toEqual({
      ok: false,
      field: "birthDay",
    });
  });

  it("refuses half a birthday and clears the whole pair together", () => {
    expect(profileFieldsForWrite({ birthDay: 5 })).toEqual({ ok: false, field: "birthDay" });
    expect(profileFieldsForWrite({ birthMonth: 5 })).toEqual({ ok: false, field: "birthDay" });
    expect(profileFieldsForWrite({ birthDay: 5, birthMonth: null })).toEqual({
      ok: false,
      field: "birthDay",
    });
    expect(profileFieldsForWrite({ birthDay: null, birthMonth: null })).toEqual({
      ok: true,
      data: { birthDay: null, birthMonth: null },
    });
  });

  it("normalizes the country and refuses a code outside ISO 3166-1", () => {
    expect(profileFieldsForWrite({ country: " by " })).toEqual({ ok: true, data: { country: "BY" } });
    expect(profileFieldsForWrite({ country: null })).toEqual({ ok: true, data: { country: null } });
    expect(profileFieldsForWrite({ country: "XX" })).toEqual({ ok: false, field: "country" });
  });

  it("trims «Обо мне», clears a blank text and caps it at 500 characters", () => {
    expect(profileFieldsForWrite({ about: "  Привет  " })).toEqual({
      ok: true,
      data: { about: "Привет" },
    });
    expect(profileFieldsForWrite({ about: "   " })).toEqual({ ok: true, data: { about: null } });
    expect(profileFieldsForWrite({ about: null })).toEqual({ ok: true, data: { about: null } });
    expect(profileFieldsForWrite({ about: "я".repeat(500) }).ok).toBe(true);
    expect(profileFieldsForWrite({ about: `  ${"я".repeat(500)}  ` }).ok).toBe(true);
    expect(profileFieldsForWrite({ about: "я".repeat(501) })).toEqual({
      ok: false,
      field: "about",
    });
  });

  it("passes the visibility switch through and mirrors it into the three levels", () => {
    expect(profileFieldsForWrite({ profileVisibleToFriends: false })).toEqual({
      ok: true,
      data: { profileVisibleToFriends: false, profileVisibility: "NOBODY" },
    });
    expect(profileFieldsForWrite({ profileVisibleToFriends: true })).toEqual({
      ok: true,
      data: { profileVisibleToFriends: true, profileVisibility: "FRIENDS" },
    });
  });

  it("keeps «Все» when a legacy switch is turned on again", () => {
    expect(
      profileFieldsForWrite(
        { profileVisibleToFriends: true },
        { profileVisibility: "EVERYONE" },
      ),
    ).toEqual({
      ok: true,
      data: { profileVisibleToFriends: true, profileVisibility: "EVERYONE" },
    });
    expect(
      profileFieldsForWrite({ profileVisibleToFriends: true }, { profileVisibility: "NOBODY" }),
    ).toEqual({
      ok: true,
      data: { profileVisibleToFriends: true, profileVisibility: "FRIENDS" },
    });
  });

  it("writes the three levels into both columns, the new one winning", () => {
    for (const visibility of ["NOBODY", "FRIENDS", "EVERYONE"] as const) {
      expect(profileFieldsForWrite({ profileVisibility: visibility })).toEqual({
        ok: true,
        data: {
          profileVisibility: visibility,
          profileVisibleToFriends: visibility !== "NOBODY",
        },
      });
    }
    expect(
      profileFieldsForWrite({ profileVisibility: "EVERYONE", profileVisibleToFriends: false }),
    ).toEqual({
      ok: true,
      data: { profileVisibility: "EVERYONE", profileVisibleToFriends: true },
    });
  });

  it("writes the year on its own, clears it, and refuses a year outside 1900..current", () => {
    expect(profileFieldsForWrite({ birthYear: 1990 })).toEqual({
      ok: true,
      data: { birthYear: 1990 },
    });
    expect(profileFieldsForWrite({ birthYear: null })).toEqual({
      ok: true,
      data: { birthYear: null },
    });
    expect(profileFieldsForWrite({ birthYear: 1900 }).ok).toBe(true);
    expect(profileFieldsForWrite({ birthYear: new Date().getUTCFullYear() }).ok).toBe(true);
    expect(profileFieldsForWrite({ birthYear: 1899 })).toEqual({
      ok: false,
      field: "birthYear",
    });
    expect(profileFieldsForWrite({ birthYear: new Date().getUTCFullYear() + 1 })).toEqual({
      ok: false,
      field: "birthYear",
    });
    expect(profileFieldsForWrite({ birthYear: 1990.5 })).toEqual({
      ok: false,
      field: "birthYear",
    });
    // The year does not need the day-and-month pair.
    expect(profileFieldsForWrite({ birthDay: null, birthMonth: null, birthYear: 2000 })).toEqual({
      ok: true,
      data: { birthDay: null, birthMonth: null, birthYear: 2000 },
    });
  });
});
