import { myProfileSchema, type MyProfile } from "@gift-list/contracts";
import { storedTimeZone } from "@/lib/time-zone";

/**
 * CLE-129/T8.1 (D-58, AD-29): every read of the current user's profile fields
 * goes through one select and one mapper, so `GET` and `PATCH`
 * `/api/v1/me/profile` cannot drift. `timeZone` is normalized like `/me` does.
 *
 * CLE-154 (D-74): `birthYear` and the three-level `profileVisibility` are read
 * only here — the owner's own answer. The transitional boolean is derived from
 * `profileVisibility` (anything but `NOBODY` is `true`), so a build that
 * predates the radio sees its switch in the right position even before it is
 * updated.
 */
export const myProfileSelect = {
  id: true,
  email: true,
  name: true,
  nick: true,
  timeZone: true,
  hideFromSearch: true,
  birthDay: true,
  birthMonth: true,
  birthYear: true,
  gender: true,
  country: true,
  about: true,
  profileVisibility: true,
} as const;

export type MyProfileRow = {
  id: string;
  email: string;
  name: string;
  nick: string;
  timeZone: string | null;
  hideFromSearch: boolean;
  birthDay: number | null;
  birthMonth: number | null;
  birthYear: number | null;
  gender: "MALE" | "FEMALE" | null;
  country: string | null;
  about: string | null;
  profileVisibility: "NOBODY" | "FRIENDS" | "EVERYONE";
};

export function myProfileFromRow(row: MyProfileRow): MyProfile {
  return myProfileSchema.parse({
    ...row,
    timeZone: storedTimeZone(row.timeZone),
    profileVisibleToFriends: row.profileVisibility !== "NOBODY",
  });
}
