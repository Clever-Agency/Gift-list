// CLE-129/T8.2, CLE-154 (AD-7 ред. 2026-11-29, D-74, AD-29): who gets somebody's
// profile fields.
import { describe, expect, it } from "vitest";
import {
  canSeeProfileDetails,
  profileDetailsFor,
  toVisibleProfileDetails,
  type ProfileDetailsRow,
} from "./profile-details";

const ANNA = { id: "u1", profileVisibility: "FRIENDS" } as const;
const ANNA_CLOSED = { id: "u1", profileVisibility: "NOBODY" } as const;
const ANNA_OPEN = { id: "u1", profileVisibility: "EVERYONE" } as const;
const VIEWER = { id: "u9" } as const;

const ROW: ProfileDetailsRow = {
  birthDay: 14,
  birthMonth: 6,
  gender: "FEMALE",
  country: "BY",
  about: "Люблю походы и книги.",
};

const DETAIL_KEYS = ["about", "birthDay", "birthMonth", "country", "gender"];
const OWN_KEYS = [...DETAIL_KEYS, "profileVisibleToFriends"].sort();

describe("ProfileDetailsPolicy — кто видит поля профиля (AD-7/AD-29)", () => {
  it("self: видит всегда при любом значении видимости", () => {
    for (const owner of [ANNA, ANNA_CLOSED, ANNA_OPEN]) {
      expect(canSeeProfileDetails(owner, owner, { friend: false })).toBe(true);
    }
  });

  it("«Друзья»: поля видит принятый друг, подписчик и незнакомый — нет", () => {
    expect(canSeeProfileDetails(VIEWER, ANNA, { friend: true })).toBe(true);
    expect(canSeeProfileDetails(VIEWER, ANNA, { friend: false })).toBe(false);
  });

  it("«Никто»: друг не видит полей", () => {
    expect(canSeeProfileDetails(VIEWER, ANNA_CLOSED, { friend: true })).toBe(false);
    expect(canSeeProfileDetails(VIEWER, ANNA_CLOSED, { friend: false })).toBe(false);
  });

  it("«Все»: видит любой вошедший — друг, подписчик и незнакомый", () => {
    expect(canSeeProfileDetails(VIEWER, ANNA_OPEN, { friend: true })).toBe(true);
    expect(canSeeProfileDetails(VIEWER, ANNA_OPEN, { friend: false })).toBe(true);
  });

  it("аноним не видит полей ни при каком значении", () => {
    for (const owner of [ANNA, ANNA_CLOSED, ANNA_OPEN]) {
      expect(canSeeProfileDetails(null, owner, { friend: true })).toBe(false);
      expect(canSeeProfileDetails(null, owner, { friend: false })).toBe(false);
    }
  });

  it("Block — это закрытый 404 до этой политики, поэтому факта block у неё нет", () => {
    // The type carries one fact on purpose; an impossible state cannot be passed.
    expect(Object.keys({ friend: false })).toEqual(["friend"]);
    expect(canSeeProfileDetails(VIEWER, ANNA_OPEN, { friend: false })).toBe(true);
  });

  it("неизвестное значение из устаревшей фикстуры закрывает поля, а не открывает", () => {
    const stale = { id: "u1" } as unknown as { id: string; profileVisibility: "FRIENDS" };
    expect(canSeeProfileDetails(VIEWER, stale, { friend: true })).toBe(false);
  });
});

describe("profileDetailsFor — маппер блока details", () => {
  it("другу отдаёт ровно пять полей и никогда переключатель", () => {
    const details = profileDetailsFor(VIEWER, ANNA, { friend: true }, ROW);

    expect(details).toEqual(ROW);
    expect(Object.keys(details ?? {}).sort()).toEqual(DETAIL_KEYS);
    expect(details).not.toHaveProperty("profileVisibleToFriends");
  });

  it("незнакомому отдаёт пять полей при «Все»", () => {
    const details = profileDetailsFor(VIEWER, ANNA_OPEN, { friend: false }, ROW);

    expect(details).toEqual(ROW);
    expect(Object.keys(details ?? {}).sort()).toEqual(DETAIL_KEYS);
  });

  it("себе отдаёт поля вместе с переходным переключателем", () => {
    const details = profileDetailsFor(ANNA, ANNA, { friend: false }, ROW);

    expect(details).toEqual({ ...ROW, profileVisibleToFriends: true });
    expect(Object.keys(details ?? {}).sort()).toEqual(OWN_KEYS);

    const closed = profileDetailsFor(ANNA_CLOSED, ANNA_CLOSED, { friend: false }, ROW);
    expect(closed?.profileVisibleToFriends).toBe(false);

    const open = profileDetailsFor(ANNA_OPEN, ANNA_OPEN, { friend: false }, ROW);
    expect(open?.profileVisibleToFriends).toBe(true);
  });

  it("остальным не отдаёт блок вообще — ключа details нет, а не null", () => {
    expect(profileDetailsFor(VIEWER, ANNA, { friend: false }, ROW)).toBeUndefined();
    expect(profileDetailsFor(VIEWER, ANNA_CLOSED, { friend: true }, ROW)).toBeUndefined();
    expect(profileDetailsFor(null, ANNA_OPEN, { friend: true }, ROW)).toBeUndefined();
  });

  it("не подменяет «не задано» отсутствием ключа внутри блока", () => {
    const empty = toVisibleProfileDetails({
      birthDay: null,
      birthMonth: null,
      gender: null,
      country: null,
      about: null,
    });

    expect(Object.keys(empty).sort()).toEqual(DETAIL_KEYS);
    expect(empty).toEqual({
      birthDay: null,
      birthMonth: null,
      gender: null,
      country: null,
      about: null,
    });
  });
});
