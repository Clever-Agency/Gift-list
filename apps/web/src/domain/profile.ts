// CLE-129/T8.1 (D-58, AD-29) — the profile fields of `User`. Rules only: no
// Prisma, no React/Next.js (AD-1). The contract validates the wire shape;
// this module re-checks the same invariants for direct callers of the use-case
// and normalizes the values into the shape the row writer needs.
import {
  ABOUT_MAX,
  BIRTH_YEAR_MIN,
  isCountryCode,
  isValidBirthDate,
  latestBirthYear,
  type ProfileUpdateBody,
  type ProfileVisibility,
} from "@gift-list/contracts";

/** The columns `PATCH /api/v1/me/profile` may write; absent key = no change. */
export type ProfileWrite = {
  birthDay?: number | null;
  birthMonth?: number | null;
  birthYear?: number | null;
  gender?: "MALE" | "FEMALE" | null;
  country?: string | null;
  about?: string | null;
  /** CLE-154: the source-of-truth visibility column. */
  profileVisibility?: ProfileVisibility;
  /** The transitional column; written together with `profileVisibility`. */
  profileVisibleToFriends?: boolean;
};

/**
 * The stored visibility a legacy write is applied to. A build that predates the
 * radio sends only the boolean; the write has to keep its meaning without
 * silently narrowing «Все» to «Друзья».
 */
export type ProfileFieldsCurrent = { readonly profileVisibility: ProfileVisibility };

export type ProfileWriteResult =
  | { readonly ok: true; readonly data: ProfileWrite }
  | { readonly ok: false; readonly field: "birthDay" | "birthYear" | "country" | "about" };

/**
 * AD-29 (D-74): the legacy switch maps onto the three levels. Off hides the
 * fields from everybody but the owner; on keeps «Все» if it was already chosen,
 * otherwise opens them to friends. That is «на» in the old wording, and it
 * never narrows a wider setting by accident.
 */
function legacyVisibility(
  visible: boolean,
  current: ProfileFieldsCurrent | undefined,
): ProfileVisibility {
  if (!visible) return "NOBODY";
  return current?.profileVisibility === "EVERYONE" ? "EVERYONE" : "FRIENDS";
}

/**
 * Turns a contract-valid body into the update payload.
 *
 * The birthday is a pair and is validated again here: half a pair and a day
 * that does not exist in that month (30 February) are refused on `birthDay`;
 * 29 February is valid because no year is stored (AD-23). The year is separate,
 * optional, and checked against the database CHECK range (1900…current year).
 * The country is trimmed and upper-cased (`"by"` → `"BY"`) before the ISO list
 * is checked. An empty or blank «Обо мне» becomes `null`, and the 500-character
 * cap is measured after trimming.
 *
 * CLE-154: `profileVisibility` is written into the new column and mirrored into
 * the transitional boolean; a legacy boolean writes both too. The server always
 * writes both columns and reads the new one (AD-29, expand-then-contract).
 */
export function profileFieldsForWrite(
  input: ProfileUpdateBody,
  current?: ProfileFieldsCurrent,
): ProfileWriteResult {
  const dayGiven = input.birthDay !== undefined;
  const monthGiven = input.birthMonth !== undefined;
  if (dayGiven || monthGiven) {
    const day = input.birthDay ?? null;
    const month = input.birthMonth ?? null;
    if ((day === null) !== (month === null)) return { ok: false, field: "birthDay" };
    if (day !== null && month !== null && !isValidBirthDate(day, month)) {
      return { ok: false, field: "birthDay" };
    }
  }

  if (input.birthYear !== undefined && input.birthYear !== null) {
    const year = input.birthYear;
    if (!Number.isInteger(year) || year < BIRTH_YEAR_MIN || year > latestBirthYear()) {
      return { ok: false, field: "birthYear" };
    }
  }

  const data: ProfileWrite = {};
  if (dayGiven) data.birthDay = input.birthDay ?? null;
  if (monthGiven) data.birthMonth = input.birthMonth ?? null;
  if (input.birthYear !== undefined) data.birthYear = input.birthYear;
  if (input.gender !== undefined) data.gender = input.gender;

  if (input.country !== undefined) {
    if (input.country === null) {
      data.country = null;
    } else {
      const country = input.country.trim().toUpperCase();
      if (!isCountryCode(country)) return { ok: false, field: "country" };
      data.country = country;
    }
  }

  if (input.about !== undefined) {
    if (input.about === null) {
      data.about = null;
    } else {
      const about = input.about.trim();
      if (about.length > ABOUT_MAX) return { ok: false, field: "about" };
      data.about = about === "" ? null : about;
    }
  }

  if (input.profileVisibility !== undefined) {
    data.profileVisibility = input.profileVisibility;
    data.profileVisibleToFriends = input.profileVisibility !== "NOBODY";
  } else if (input.profileVisibleToFriends !== undefined) {
    data.profileVisibleToFriends = input.profileVisibleToFriends;
    data.profileVisibility = legacyVisibility(input.profileVisibleToFriends, current);
  }
  return { ok: true, data };
}
