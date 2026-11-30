// AD-7 (ред. 2026-11-26, D-58, FR-54, FR-55) / AD-29 — who gets somebody's
// profile fields. Rules only: no Prisma, no React/Next.js here (AD-1). The
// caller gathers the identity, the stored row and the one relation fact from
// outside; this module only decides whether the fields travel.
import type {
  Gender,
  ProfileDetails,
  ProfileVisibility,
  VisibleProfileDetails,
} from "@gift-list/contracts";

/** The person asking for the profile; `null` is an anonymous visitor. */
export type ProfileDetailsViewer = { readonly id: string } | null;

/** The owner of the profile and the one setting that opens the fields. */
export type ProfileDetailsOwner = {
  readonly id: string;
  /** CLE-154: `profileVisibility` is the source of truth (AD-29). */
  readonly profileVisibility: ProfileVisibility;
};

/**
 * The only relation fact the profile gate reads: an accepted `Friendship`.
 * A subscription, a contact match and a `/l/:token` visit are deliberately not
 * part of this type, so no caller can widen the rule by passing them.
 */
export type ProfileDetailsRelations = { readonly friend: boolean };

/** The stored values; the switch is not part of what another viewer sees. */
export type ProfileDetailsRow = {
  readonly birthDay: number | null;
  readonly birthMonth: number | null;
  readonly gender: Gender | null;
  readonly country: string | null;
  readonly about: string | null;
};

/**
 * AD-7 ред. 2026-11-29 (D-74) / AD-29: the owner always sees their own fields.
 * For anybody else the owner's `profileVisibility` decides: `NOBODY` hides
 * them from everybody but the owner, `FRIENDS` opens them to an accepted friend,
 * and `EVERYONE` to any signed-in viewer who can open the profile — a
 * subscriber, a contact match and a stranger alike. A guest by `/l/:token` or an
 * invite and an anonymous visitor never get the fields, whatever the value. A
 * `Block` in either direction is already the closed HTTP 404 `NOT_FOUND` before
 * this rule runs (AD-7 step 2), so it is not a fact here: a blocked profile has
 * no answer to widen or narrow.
 */
export function canSeeProfileDetails(
  viewer: ProfileDetailsViewer,
  owner: ProfileDetailsOwner,
  relations: ProfileDetailsRelations,
): boolean {
  if (viewer === null) return false;
  if (viewer.id === owner.id) return true;
  switch (owner.profileVisibility) {
    case "EVERYONE":
      return true;
    case "FRIENDS":
      return relations.friend;
    case "NOBODY":
      return false;
  }
  // An unknown value can only come from a stale fixture; keep the fields closed.
  return false;
}

/** The five fields as the owner stored them, without the switch. */
export function toVisibleProfileDetails(row: ProfileDetailsRow): VisibleProfileDetails {
  return {
    birthDay: row.birthDay,
    birthMonth: row.birthMonth,
    gender: row.gender,
    country: row.country,
    about: row.about,
  };
}

/**
 * The `details` block of `/u/:nick`, or `undefined` when the viewer may not see
 * it. `undefined` becomes an absent key, not a `null` stub: a hidden profile
 * must not reveal that the owner filled anything in. The transitional switch
 * travels only in the owner's own answer, next to their fields, mirrored from
 * the three-level setting; the setting itself and the year of birth live in
 * `GET /api/v1/me/profile` only.
 */
export function profileDetailsFor(
  viewer: ProfileDetailsViewer,
  owner: ProfileDetailsOwner,
  relations: ProfileDetailsRelations,
  row: ProfileDetailsRow,
): ProfileDetails | undefined {
  if (!canSeeProfileDetails(viewer, owner, relations)) return undefined;

  const details = toVisibleProfileDetails(row);
  if (viewer !== null && viewer.id === owner.id) {
    return {
      ...details,
      profileVisibleToFriends: owner.profileVisibility !== "NOBODY",
    };
  }
  return details;
}
