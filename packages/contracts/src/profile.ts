// Profile fields of `User` (CLE-129/T8.1, D-58, AD-29). Rules only: no React,
// Prisma or env. The server stores the values; the client renders them.
import { z } from "zod";

/**
 * AD-29: closed set of genders. `null` means "not specified" and is the
 * default for everybody, so the column is nullable and the field is optional.
 */
export const GENDERS = ["MALE", "FEMALE"] as const;

export const genderSchema = z.enum(GENDERS);

export type Gender = (typeof GENDERS)[number];

/**
 * AD-29 ред. 2026-11-29 (D-74, FR-43, FR-55): who sees the profile fields —
 * the birthday (day and month, never the year), the gender, the country and
 * «Обо мне». `NOBODY` is the owner alone, `FRIENDS` an accepted friend,
 * `EVERYONE` any signed-in viewer who can open the profile (not blocked),
 * including subscribers and strangers. A guest by `/l/:token` or invite and an
 * anonymous visitor never get the fields, whatever the value.
 */
export const PROFILE_VISIBILITIES = ["NOBODY", "FRIENDS", "EVERYONE"] as const;

export const profileVisibilitySchema = z.enum(PROFILE_VISIBILITIES);

export type ProfileVisibility = (typeof PROFILE_VISIBILITIES)[number];

/** AD-29: a new account opens its fields to accepted friends. */
export const DEFAULT_PROFILE_VISIBILITY: ProfileVisibility = "FRIENDS";

/**
 * AD-29/FR-58: the year of birth sits next to the birthday, is optional and is
 * never part of another viewer's answer. The lower bound mirrors the database
 * CHECK; the upper bound is the current year, so a future year is `VALIDATION`.
 */
export const BIRTH_YEAR_MIN = 1900;

/** The latest acceptable year of birth — the current year in UTC. */
export function latestBirthYear(): number {
  return new Date().getUTCFullYear();
}

/**
 * AD-29: «Обо мне» is plain text of at most 500 Unicode code points. The unit
 * is the one Zod counts with `max()` and the one PostgreSQL `char_length()`
 * counts in the migration CHECK, so the form, the contract and the column agree.
 */
export const ABOUT_MAX = 500;

/**
 * ISO 3166-1 alpha-2, packed two letters per code to keep the app bundle small
 * (the budget in AGENTS.md is a couple of kilobytes). `Intl.supportedValuesOf()`
 * has no `region` key, so the list lives here instead of being generated at
 * runtime; the client builds the display names with `Intl.DisplayNames`
 * (AD-29) and the server stores only the upper-case code.
 */
const COUNTRY_CODES_PACKED =
  "ADAEAFAGAIALAMAOAQARASATAUAWAXAZBABBBDBEBFBGBHBIBJBLBMBNBOBQBRBSBTBVBWBYBZCACCCDCFCGCHCICKCLCMCNCOCRCUCVCWCXCYCZDEDJDKDMDODZECEEEGEHERESETFIFJFKFMFOFRGAGBGDGEGFGGGHGIGLGMGNGPGQGRGSGTGUGWGYHKHMHNHRHTHUIDIEILIMINIOIQIRISITJEJMJOJPKEKGKHKIKMKNKPKRKWKYKZLALBLCLILKLRLSLTLULVLYMAMCMDMEMFMGMHMKMLMMMNMOMPMQMRMSMTMUMVMWMXMYMZNANCNENFNGNINLNONPNRNUNZOMPAPEPFPGPHPKPLPMPNPRPSPTPWPYQARERORSRURWSASBSCSDSESGSHSISJSKSLSMSNSOSRSSSTSVSXSYSZTCTDTFTGTHTJTKTLTMTNTOTRTTTVTWTZUAUGUMUSUYUZVAVCVEVGVIVNVUWFWSYEYTZAZMZW";

/** The whole ISO 3166-1 alpha-2 list (249 codes), never mutated. */
export const COUNTRY_CODES: readonly string[] = COUNTRY_CODES_PACKED.match(/.{2}/g) ?? [];

const COUNTRY_CODE_SET = new Set(COUNTRY_CODES);

/** True for an upper-case ISO 3166-1 alpha-2 code from {@link COUNTRY_CODES}. */
export function isCountryCode(value: string): boolean {
  return COUNTRY_CODE_SET.has(value);
}

/**
 * AD-23/AD-29: a birthday is stored without a year, so 29 February is allowed
 * and February stops at 29. The check is by month only; a year never reaches it.
 */
export function isValidBirthDate(day: number, month: number): boolean {
  if (!Number.isInteger(day) || !Number.isInteger(month)) return false;
  if (month < 1 || month > 12) return false;
  const lastDay = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 0;
  return day >= 1 && day <= lastDay;
}

/** Empty form inputs arrive as `""`; they mean "no value", not an invalid one. */
function blankToNull(value: unknown): unknown {
  return typeof value === "string" && value.trim() === "" ? null : value;
}

/**
 * PostgreSQL cannot store `U+0000` in `text`, so a body carrying it would pass
 * the length rules and fail only on insert — a 500 instead of `VALIDATION`.
 */
function hasNoNul(value: string): boolean {
  return !value.includes("\u0000");
}

const birthDayFieldSchema = z.number().int().min(1).max(31).nullable().optional();
const birthMonthFieldSchema = z.number().int().min(1).max(12).nullable().optional();

/**
 * AD-29/FR-58: the year is a single optional number, cleared with `null`. It
 * does not follow the birthday pair: the day and month may stay while the year
 * is cleared, and the other way round.
 */
const birthYearFieldSchema = z
  .number()
  .int()
  .min(BIRTH_YEAR_MIN)
  .refine((year) => year <= latestBirthYear(), {
    message: "Birth year cannot be in the future",
  })
  .nullable()
  .optional();

/**
 * The country is stored as the code. Surrounding spaces are trimmed and the
 * code is upper-cased before the list is checked, so `"by"` is accepted and
 * stored as `"BY"`; a value outside the list is `VALIDATION` (AD-29).
 */
const countryFieldSchema = z.preprocess(
  blankToNull,
  z
    .string()
    .trim()
    .toUpperCase()
    .refine(isCountryCode, { message: "country must be an ISO 3166-1 alpha-2 code" })
    .nullable()
    .optional(),
);

const aboutFieldSchema = z.preprocess(
  blankToNull,
  z
    .string()
    .trim()
    .max(ABOUT_MAX)
    .refine(hasNoNul, { message: "Text cannot contain NUL" })
    .nullable()
    .optional(),
);

/**
 * AD-29: the profile fields as they sit on `User` and as `GET /api/v1/me/profile`
 * answers them. All of them are required in the answer: `null` is "not set", not
 * a missing key, so the screen can tell an empty field from an absent one.
 * `birthYear` is the owner's alone and never rides in another viewer's answer.
 * `profileVisibility` is the source of truth of the transition; the legacy
 * boolean `profileVisibleToFriends` is still answered (derived: a visibility
 * other than `NOBODY` is `true`) so a build that predates the radio keeps
 * showing its switch correctly until it is updated.
 */
export const profileFieldsSchema = z.strictObject({
  birthDay: z.number().int().nullable(),
  birthMonth: z.number().int().nullable(),
  birthYear: z.number().int().nullable(),
  gender: genderSchema.nullable(),
  country: z.string().nullable(),
  about: z.string().nullable(),
  profileVisibility: profileVisibilitySchema,
  profileVisibleToFriends: z.boolean(),
});

export type ProfileFields = z.infer<typeof profileFieldsSchema>;

/**
 * The five detail fields of somebody else's profile (AD-7 ред. 2026-11-26,
 * AD-29): the birthday pair, the gender, the ISO country code and «Обо мне».
 * `null` means "not set", so the screen tells an empty field from a missing one.
 * Every key is required inside the block, and the block itself is absent from
 * the answer unless the viewer may see it — a hidden profile must not even show
 * that the fields exist.
 */
const profileDetailsFields = {
  birthDay: z.number().int().nullable(),
  birthMonth: z.number().int().nullable(),
  gender: genderSchema.nullable(),
  country: z.string().nullable(),
  about: z.string().nullable(),
} as const;

/** What an accepted friend sees when the owner opened the switch. */
export const visibleProfileDetailsSchema = z.strictObject(profileDetailsFields);

export type VisibleProfileDetails = z.infer<typeof visibleProfileDetailsSchema>;

/**
 * The optional `details` block of `GET /api/v1/u/:nick` (AD-7, AD-29). The owner
 * also gets the legacy `profileVisibleToFriends` switch back — it is their own
 * setting, mirrored from `profileVisibility` during the transition; a friend
 * never does, because the switch is not part of somebody else's answer. The new
 * three-level setting and the birth year live only in `GET /api/v1/me/profile`,
 * never in a profile block.
 */
export const profileDetailsSchema = z.strictObject({
  ...profileDetailsFields,
  profileVisibleToFriends: z.boolean().optional(),
});

export type ProfileDetails = z.infer<typeof profileDetailsSchema>;

/**
 * `PATCH /api/v1/me/profile` (AD-29). Every field is optional: an absent key
 * means "leave as is", `null` means "clear". A birthday is one pair — a body
 * that touches it must carry **both** `birthDay` and `birthMonth` (or both
 * `null`), because a single day cannot be stored: the pair rule is checked
 * here and again on the server. The year is a separate optional field and is
 * cleared on its own.
 *
 * CLE-154: `profileVisibility` is the new three-level setting; the legacy
 * boolean is still accepted from a build that predates the radio. When both
 * arrive the new value wins, and the server mirrors it into the old column.
 */
export const profileUpdateBodySchema = z
  .strictObject({
    birthDay: birthDayFieldSchema,
    birthMonth: birthMonthFieldSchema,
    birthYear: birthYearFieldSchema,
    gender: genderSchema.nullable().optional(),
    country: countryFieldSchema,
    about: aboutFieldSchema,
    profileVisibility: profileVisibilitySchema.optional(),
    profileVisibleToFriends: z.boolean().optional(),
  })
  .superRefine(function checkBirthDate(value, ctx) {
    const hasDay = value.birthDay !== undefined && value.birthDay !== null;
    const hasMonth = value.birthMonth !== undefined && value.birthMonth !== null;
    if (hasDay !== hasMonth) {
      ctx.addIssue({
        code: "custom",
        path: ["birthDay"],
        message: "Birth day and month are set together",
      });
      return;
    }
    if (hasDay && hasMonth && !isValidBirthDate(value.birthDay as number, value.birthMonth as number)) {
      ctx.addIssue({
        code: "custom",
        path: ["birthDay"],
        message: "Birth day does not exist in that month",
      });
    }
  });

export type ProfileUpdateBody = z.infer<typeof profileUpdateBodySchema>;
