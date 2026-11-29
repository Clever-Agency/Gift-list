import {
  isNotFound,
  listDataSchema,
  type GiftCard,
  type ProfileDetails,
  type ProfileInviteCooldown,
  type ProfileRelationship,
  type VisiblePersonalDate,
} from "@gift-list/contracts";
import { apiRequest, type ClientResult } from "@/api/client";
import { profileRoute } from "@/profile/profile-route";

/** The two owner fields a nick read may name (Story 3.4.1). */
export type ProfileOwner = {
  readonly displayName: string;
  readonly nick: string;
};

/**
 * The profile read has three outcomes: a named profile, the closed `not_found`
 * gate, or a failed request. A found profile without the owner block is treated
 * as the same closed gate, like the link screen, so the app never renders an
 * unnamed profile the server did not describe.
 */
export type ProfileResult =
  | {
      ok: true;
      access: "gifts";
      gifts: GiftCard[];
      owner: ProfileOwner;
      relationship: ProfileRelationship;
      /**
       * The owner's immutable share token (AD-6). Only the owner's own profile
       * answer carries it; another viewer's answer has no such key, so the copy
       * action of the header can never hand a visitor the owner's link.
       */
      publicToken?: string;
      /** Present only while the server reports a live rejection cooldown. */
      inviteCooldown?: ProfileInviteCooldown;
      /**
       * Story 4.6: the viewer's directed subscription to this owner. Absence
       * reads as `false`, so a body without the flag never claims a
       * subscription the server did not report.
       */
      subscribed?: boolean;
      /**
       * CLE-129/T8.4 (AD-7, AD-29): the profile details the server allowed this
       * viewer — a birthday pair without a year, gender, country and «Обо мне».
       * Absence means the block was hidden, so the screen shows nothing of it and
       * never rebuilds a hidden field from any other source.
       */
      details?: ProfileDetails;
      /**
       * Story 7.5 (AD-23): the dates the server allowed this viewer. Absence
       * means none were visible; the screen draws no block then.
       */
      dates?: VisiblePersonalDate[];
    }
  | { ok: true; access: "not_found" }
  | { ok: false; invalid: true }
  | Exclude<ClientResult<unknown>, { ok: true }>;

/**
 * Story 3.4 / AD-7, AD-12: `GET /api/v1/u/:nick` through the shared
 * `apiRequest` transport (cookie on the web, bearer on the phone). The server
 * applies `VisibilityPolicy`; the client only checks the AD-12 envelope and
 * never filters wishes by visibility on its own. The one `NOT_FOUND` refusal is
 * the closed `access: "not_found"` state of the screen; a malformed segment is
 * the same state before a request, matching the server route.
 *
 * Story 4.1.3 reads the closed `relationship` from this same answer and never
 * derives it from the cards it received.
 *
 * Story 4.2.3 reads the profile-only `inviteCooldown` from the same answer. It
 * still never filters wishes by visibility: only the server decides that.
 *
 * Story 4.6 reads the profile-only `subscribed` flag for the subscription
 * switch. It is one fact, not a relationship, and it never widens the list.
 */
export async function fetchProfile(nick: string): Promise<ProfileResult> {
  const route = profileRoute(nick);
  if (route === null) return { ok: true, access: "not_found" };

  const result = await apiRequest<unknown>(`/api/v1/u/${encodeURIComponent(route.nick)}`);
  if (isNotFound(result)) return { ok: true, access: "not_found" };
  if (!result.ok) return result;

  const parsed = listDataSchema.safeParse(result.data);
  if (!parsed.success) return { ok: false, invalid: true };

  if (parsed.data.owner === undefined) return { ok: true, access: "not_found" };

  return {
    ok: true,
    access: "gifts",
    gifts: parsed.data.gifts,
    owner: parsed.data.owner,
    // Only `/u/:nick` adds this closed field (Story 4.1.2). A body without it
    // cannot claim a friendship: the weakest relation is the safe default.
    relationship: parsed.data.relationship ?? "NONE",
    // AD-6: only the owner's own profile answer carries the share token; a
    // stranger, a friend or a subscriber gets no key, so the header menu of their
    // profile has nothing to copy.
    ...(parsed.data.publicToken === undefined
      ? {}
      : { publicToken: parsed.data.publicToken }),
    // Story 4.2.3: the profile-only live rejection window. Absence means the
    // window is closed, so the screen shows no cooldown text at all.
    ...(parsed.data.inviteCooldown === undefined
      ? {}
      : { inviteCooldown: parsed.data.inviteCooldown }),
    // Story 4.6: the profile-only viewer-to-owner flag. Absence is "not
    // subscribed"; the wishlist stays exactly as the server filtered it.
    ...(parsed.data.subscribed === undefined ? {} : { subscribed: parsed.data.subscribed }),
    // CLE-129/T8.4: the optional `details` block of `/u/:nick` (AD-7, AD-29). A
    // key that is absent is a hidden block: the screen must not invent fields.
    ...(parsed.data.details === undefined ? {} : { details: parsed.data.details }),
    // CLE-141/Story 7.5: the optional visible dates. Absence means none.
    ...(parsed.data.dates === undefined ? {} : { dates: parsed.data.dates }),
  };
}
