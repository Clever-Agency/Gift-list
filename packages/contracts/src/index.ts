// Wire contract shared by apps/web and apps/mobile (AD-12, AD-26).
// No React, Prisma or env here: the package must load in any client.
import { z } from "zod";
import {
  CURRENCIES,
  GIFT_STATUSES,
  OWNER_ACTIONS,
  QUANTITIES,
  RESERVATION_LABELS,
  RESERVATION_PHASES,
  VISIBILITIES,
} from "./enums";
import { PROFILE_RELATIONSHIPS, profileInviteCooldownSchema } from "./friendship";
import { visiblePersonalDateSchema } from "./personal-dates";
import { profileDetailsSchema, profileFieldsSchema } from "./profile";

export const ERROR_CODES = [
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "VALIDATION",
  "RATE_LIMITED",
] as const;

export const errorCodeSchema = z.enum(ERROR_CODES);

export type ErrorCode = (typeof ERROR_CODES)[number];

export const ERROR_REASONS = [
  "EMAIL_TAKEN",
  "NICK_TAKEN",
  "DUE_OUT_OF_RANGE",
  "DATES_LIMIT",
  /**
   * An editor tried to publish an editorial collection with no ideas (Story
   * 10.1, CLE-143). Always rides with `code: "VALIDATION"`; users would get a
   * blank collection screen, so the server refuses. The client shows
   * `errors.reason.COLLECTION_EMPTY`.
   */
  "COLLECTION_EMPTY",
  /**
   * An editor tried to publish a collection whose own text or one idea has no
   * translation in `DEFAULT_LOCALE` (Story 10.3, AD-31, CLE-157). Without it the
   * app would show a blank card or a foreign-language text as its main content.
   * Always rides with `code: "VALIDATION"`; the client shows
   * `errors.reason.COLLECTION_UNTRANSLATED`.
   */
  "COLLECTION_UNTRANSLATED",
  /**
   * A custom-tag approval asked for a catalog `slug` that already exists (Story
   * 10.2, AD-27). The slug is the immutable catalog key, so it is never reused
   * or changed; the moderator picks another one. Always rides with
   * `code: "CONFLICT"` and `field: "slug"`.
   */
  "CUSTOM_TAG_SLUG_TAKEN",
  /**
   * A moderation decision already exists for this normalized custom-tag text
   * (Story 10.2). The queue hides decided texts, so this is a stale screen or a
   * double submit; the second decision is refused instead of overwriting the
   * first. Always rides with `code: "CONFLICT"`.
   */
  "CUSTOM_TAG_DECIDED",
  /**
   * A custom tag text was deleted by ADMIN (Story 10.4, D-83). The text is
   * refused on input forever: it is neither saved as a custom tag nor linked to a
   * catalog tag. Always rides with `code: "VALIDATION"` and the field
   * `tags.<n>.text` of the first deleted text; the client shows
   * `errors.reason.CUSTOM_TAG_DELETED` («Этот тег недоступен»).
   */
  "CUSTOM_TAG_DELETED",
  /**
   * An approval named a catalog tag id that does not exist (Story 10.2). Always
   * rides with `code: "VALIDATION"` and `field: "tagId"`.
   */
  "CATALOG_TAG_MISSING",
  "RESET_LINK_STALE",
  /**
   * A rejected invite is still cooling down (Story 4.2.2, AD-10 step 3, A-16).
   * Always rides with `code: "RATE_LIMITED"` and `params: { hours }`, never with
   * the generic `RATE_LIMITED` text: the client shows "Можно снова через {hours} ч".
   */
  "INVITE_COOLDOWN",
  /**
   * The deadline of a live reservation has already passed, so extending it is
   * refused (CLE-124/S9b-2, D-12 дополнение 2026-11-25). Always rides with
   * `code: "CONFLICT"`; the client shows «Срок брони прошёл — продлить уже
   * нельзя». The wish itself and its reservation stay unchanged.
   */
  "RESERVATION_DUE_PASSED",
  /**
   * The holder asked to clear the «Купил» mark (Story 5.9, D-80, FR-64). The
   * mark is one-way: only `false → true` is accepted, so a clear request changes
   * nothing and `bought` stays `true`. Always rides with `code: "CONFLICT"`; the
   * client shows `errors.reason.RESERVATION_BOUGHT_IRREVERSIBLE`.
   */
  "RESERVATION_BOUGHT_IRREVERSIBLE",
  /**
   * The owner's own wish is archived (`archivedAt != null`), so it is read-only
   * (AD-8, FR-10 ред. 2026-11-11; CLE-82/S23.2). Always rides with
   * `code: "VALIDATION"`; the client shows the archived hint
   * «Архивное желание можно только просматривать». A foreign archived wish stays
   * `NOT_FOUND`, so this reason never reveals that somebody else's wish exists.
   */
  "GIFT_ARCHIVED",
  /**
   * The wish is `CLOSED`, which is read-only for the owner (AD-8, FR-10 ред.
   * 2026-11-11). Always rides with `code: "VALIDATION"`. The catalog sentence is
   * the same as `GIFT_ARCHIVED` on purpose (product clarification t351u,
   * CLE-82/S23.3): a closed wish and an archived one are one read-only form with
   * one caption «Архивное желание можно только просматривать».
   */
  "GIFT_CLOSED",
  /**
   * A request body exceeded the transport byte budget and was refused before
   * parsing, hashing or the database (W6). Always rides with
   * `code: "VALIDATION"` and HTTP 413; the client shows
   * `errors.reason.PAYLOAD_TOO_LARGE`.
   */
  "PAYLOAD_TOO_LARGE",
  /**
   * Another donor reserved the same SINGLE wish while this request was in flight
   * (Story 5.1, AD-9). Always rides with `code: "CONFLICT"`.
   */
  "RESERVATION_TAKEN",
  /**
   * An undo request arrived after `UNDO_WINDOW` (10 min, D-43, ARCH-A5) had
   * already closed. Always rides with `code: "CONFLICT"`; the client shows
   * «Время на отмену вышло» and keeps the card closed.
   */
  "UNDO_WINDOW_EXPIRED",
  /**
   * A registration or reset password is shorter than `PASSWORD_MIN` (UTF-16).
   * Always rides with `code: "VALIDATION"` and `field: "password"`.
   */
  "PASSWORD_TOO_SHORT",
  /**
   * A registration or reset password is longer than `PASSWORD_MAX` (UTF-16).
   * Always rides with `code: "VALIDATION"` and `field: "password"`.
   */
  "PASSWORD_TOO_LONG",
  /**
   * Have I Been Pwned flagged the password during registration or reset. Always
   * rides with `code: "VALIDATION"` and `field: "password"`; the reset token is
   * not spent.
   */
  "PASSWORD_PWNED",
  /**
   * Reset or change-password matched the account's current hash. Always rides
   * with `code: "VALIDATION"` and `field: "password"`. The reset token is not
   * spent. Registration does not use this reason.
   */
  "PASSWORD_REUSED",
] as const;

/** Closed set of machine-readable causes; the client maps them to `errors.reason.<REASON>`. */
export const errorReasonSchema = z.enum(ERROR_REASONS);

export type ErrorReason = (typeof ERROR_REASONS)[number];

export const actionErrorSchema = z.strictObject({
  ok: z.literal(false),
  code: errorCodeSchema,
  message: z.string(),
  reason: errorReasonSchema.optional(),
  /** Form field name the error belongs to. */
  field: z.string().optional(),
  /** Interpolation values for the reason message. */
  params: z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()]))
    .optional(),
});

export type ActionError = z.infer<typeof actionErrorSchema>;

export type ActionResult<T> = { ok: true; data: T } | ActionError;

/**
 * The one "not found" refusal of a public read (AD-7, AD-12, ред. 2026-11-17):
 * `GET /api/v1/l/:token`, `GET /api/v1/i/:token` and `GET /api/v1/u/:nick`
 * answer HTTP 404 with exactly these three fields. No `reason`, `field` or
 * `params`, so an unknown or malformed token/nick, a hidden or unavailable list
 * and a `Block` stay byte-identical and the cause never leaks.
 */
export const notFoundErrorSchema = actionErrorSchema
  .pick({ ok: true, code: true, message: true })
  .extend({ code: z.literal("NOT_FOUND") });

export type NotFoundError = z.infer<typeof notFoundErrorSchema>;

/** The single body of every hidden cause; `message` is diagnostic, not for screens. */
export function notFoundError(): NotFoundError {
  return { ok: false, code: "NOT_FOUND", message: "Not found" };
}

/**
 * The one way a client reads "not found": the closed `NOT_FOUND` refusal, never a
 * success envelope with `access`. Accepts the mobile `ClientResult` too, whose
 * network failure carries no `code`.
 */
export function isNotFound(result: { readonly ok: boolean; readonly code?: ErrorCode }): boolean {
  return !result.ok && result.code === "NOT_FOUND";
}

/** Envelope for every mutation and read result: `{ ok: true, data } | { ok: false, code, message, reason?, field?, params? }`. */
export function actionResultSchema<T extends z.ZodType>(data: T) {
  return z.discriminatedUnion("ok", [
    z.strictObject({ ok: z.literal(true), data }),
    actionErrorSchema,
  ]);
}

/** Current user as returned by `GET /api/v1/me` and the `getMe` action. */
export const meSchema = z.strictObject({
  id: z.string(),
  email: z.string(),
  name: z.string(),
  nick: z.string(),
  /** `null` until the client reports an IANA zone (Story 1.8). */
  timeZone: z.string().nullable(),
  /**
   * Story 3.5 (FR-8, AD-13, AD-27): the settings screen shows the switch and the
   * search hides this person from its buckets. `/u/:nick` and `/l/:token` ignore
   * the flag (AD-7).
   */
  hideFromSearch: z.boolean(),
});

export type Me = z.infer<typeof meSchema>;

/**
 * CLE-129/T8.1 (D-58, AD-29): `GET /api/v1/me/profile` answers the current user
 * with the profile fields on top of {@link meSchema}. The fields are always
 * present for the owner — unlike `/u/:nick`, where a non-friend gets none.
 */
export const myProfileSchema = z.strictObject({
  ...meSchema.shape,
  ...profileFieldsSchema.shape,
});

export type MyProfile = z.infer<typeof myProfileSchema>;

export {
  ABOUT_MAX,
  BIRTH_YEAR_MIN,
  COUNTRY_CODES,
  GENDERS,
  PROFILE_VISIBILITIES,
  genderSchema,
  isCountryCode,
  isValidBirthDate,
  latestBirthYear,
  profileDetailsSchema,
  profileFieldsSchema,
  profileUpdateBodySchema,
  profileVisibilitySchema,
  visibleProfileDetailsSchema,
  type Gender,
  type ProfileDetails,
  type ProfileFields,
  type ProfileUpdateBody,
  type ProfileVisibility,
  type VisibleProfileDetails,
} from "./profile";

export {
  CURRENCIES,
  GIFT_STATUSES,
  OWNER_ACTIONS,
  QUANTITIES,
  RESERVATION_LABELS,
  RESERVATION_PHASES,
  VISIBILITIES,
} from "./enums";

export {
  DATE_VISIBILITIES,
  DEFAULT_DATE_VISIBILITY,
  DEFAULT_DATE_YEAR_VISIBILITY,
  PERSONAL_DATES_MAX,
  PERSONAL_DATE_MIN_YEAR,
  PERSONAL_DATE_TITLE_MAX,
  USER_DATE_KINDS,
  dateVisibilitySchema,
  isPersonalDateYearAllowed,
  isValidPersonalDate,
  personalDateCreateBodySchema,
  personalDateSchema,
  personalDateUpdateBodySchema,
  userDateKindSchema,
  visiblePersonalDateSchema,
  type DateVisibility,
  type PersonalDate,
  type PersonalDateCreateBody,
  type PersonalDateUpdateBody,
  type UserDateKind,
  type VisiblePersonalDate,
} from "./personal-dates";

// Closed set: unknown keys are rejected so nothing extra (e.g. `bought`) leaks to the owner (AD-15).
export const giftCardSchema = z.strictObject({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  /** Integer minor units (two decimals). */
  priceAmount: z.number().int().nullable(),
  priceCurrency: z.enum(CURRENCIES).nullable(),
  linkUrl: z.string().nullable(),
  visibility: z.enum(VISIBILITIES),
  quantity: z.enum(QUANTITIES),
  expiresOn: z.string().nullable(),
  archivedAt: z.string().nullable(),
  /**
   * Card tag display order is part of the contract: unapproved custom tags
   * first by their stored text, then fixed tags by their immutable catalog
   * slug. The server sorts, and the client shows the first three and
   * collapses the rest.
   */
  tags: z.array(
    z.strictObject({
      catalogId: z.string().nullable(),
      label: z.string(),
    }),
  ),
  status: z.enum(GIFT_STATUSES),
  reservedBy: z
    .strictObject({
      id: z.string(),
      nick: z.string(),
      displayName: z.string(),
    })
    .nullable(),
  reservationLabel: z.enum(RESERVATION_LABELS).nullable(),
  ownerAction: z.enum(OWNER_ACTIONS).nullable(),
  /**
   * Story 5.1 (AD-12): only the live holder sees their reservation facts; the key
   * is absent for the owner and every other viewer.
   */
  reservation: z
    .strictObject({
      dueAt: z.string(),
      phase: z.enum(RESERVATION_PHASES),
      bought: z.boolean(),
      holderVisibleToOwner: z.boolean(),
      holderVisibleToOthers: z.boolean(),
    })
    .optional(),
  /**
   * Story 5.3 (ARCH-A5): the owner's closed card carries the moment its undo
   * window ends (`closedAt + UNDO_WINDOW`, ISO), even when it is already past; it
   * is `null` for every other status. The key is absent on a viewer card, so a
   * shared schema stays closed and nothing owner-only reaches a stranger.
   */
  undoUntil: z.string().nullable().optional(),
});

export type GiftCard = z.infer<typeof giftCardSchema>;

/**
 * Whose list a link or nick read describes (Story 3.3, 3.4.1): the owner's
 * public display name and nick, the heading of `/l/:publicToken` or `/u/:nick`.
 * Only those reads carry it, because only there the visitor does not already
 * know whose list they opened. A closed gate is the HTTP 404 `NOT_FOUND`
 * refusal without any list body, so a hidden list never names anybody.
 */
const listOwnerSchema = z.strictObject({
  displayName: z.string(),
  nick: z.string(),
});

/**
 * List read of a found list (AD-7, AD-12 ред. 2026-11-17): only `access: "gifts"`.
 * "Not found" is no longer a success branch: it is the HTTP 404 `NOT_FOUND`
 * refusal (see `notFoundErrorSchema`), so no list body, count or name travels.
 *
 * `publicToken` is the list's immutable share token (AD-6) and is present only in
 * the owner's answer: the owner client builds `https://{domain}/l/{publicToken}`
 * from it, while another viewer never learns the shareable link. The field is
 * optional because every viewer shares this one schema: a friend, a subscriber or
 * a link visitor answers with no token. `owner` is likewise optional: a read by
 * the link token or by nick names the owner, while an `/me` read already knows
 * it. The token does not depend on the nick, so renaming never rewrites it (A-26).
 *
 * `relationship` is the viewer's closed relation to the profile owner (Story
 * 4.1.2). It is optional because the same schema serves `/l/:token` and `/me`,
 * which must never carry it; only the `/u/:nick` use-case adds the field.
 */
export const listDataSchema = z.strictObject({
  access: z.literal("gifts"),
  gifts: z.array(giftCardSchema),
  publicToken: z.string().optional(),
  owner: listOwnerSchema.optional(),
  relationship: z.enum(PROFILE_RELATIONSHIPS).optional(),
  /**
   * Story 4.2.2 (AD-10 step 3, A-16): the viewer's live rejection cooldown with
   * this profile owner. Only `/u/:nick` adds it, so `/l/:token` and `/me` keep
   * their answer unchanged. An established friendship omits this field.
   */
  inviteCooldown: profileInviteCooldownSchema.optional(),
  /**
   * Story 2.6: the owner's archived wishes. Only the owner read adds the key;
   * a viewer answer omits it, and archived rows never appear in `gifts`.
   */
  archived: z.array(giftCardSchema).optional(),
  /** Full count of the owner's archive; `archived` holds only the newest page. */
  archivedTotal: z.number().int().nonnegative().optional(),
  /**
   * Story 4.6 (FR-46, AD-19): `true` when the viewer has a directed
   * `Subscription(viewerId → ownerId)`. Only `/u/:nick` adds it, so `/l/:token`
   * and `/me` stay unchanged; absence reads as "not subscribed". The flag is
   * one fact and never a relation: a subscriber is not a friend, and no id,
   * email or wish field rides along.
   */
  subscribed: z.boolean().optional(),
  /**
   * AD-7 ред. 2026-11-29 (D-74) / AD-29: the owner's profile fields — a birthday
   * pair without a year, gender, country and «Обо мне». Only `/u/:nick` adds the
   * block, and only for the owner (with the legacy switch) or a viewer the
   * owner's `profileVisibility` lets in: an accepted friend for `FRIENDS`, any
   * signed-in viewer who can open the profile for `EVERYONE`. Every other viewer
   * gets no key at all, so neither `/l/:token`, search, notifications nor a
   * stranger's answer can tell that the fields even exist.
   */
  details: profileDetailsSchema.optional(),
  /**
   * AD-23 (Story 7.5): the personal dates of the profile as this viewer gets
   * them — only the visible ones, without the owner's visibility switches and
   * with `year: null` when the year is hidden or absent. Only `/u/:nick` adds
   * the key; `/l/:token`, search and `/me` never do, and a profile with no
   * visible date omits it entirely, like `details`.
   */
  dates: z.array(visiblePersonalDateSchema).optional(),
});

export type ListData = z.infer<typeof listDataSchema>;

export {
  DISPLAY_NAME_MAX,
  EMAIL_MAX,
  INVITE_TOKEN_MAX,
  NICK_MAX,
  NICK_MIN,
  NICK_PATTERN,
  PASSWORD_MAX,
  PASSWORD_MIN,
  accountDeletedSchema,
  accountDeletionBodySchema,
  emailChangeAcceptedSchema,
  emailChangeBodySchema,
  emailChangeCancelledSchema,
  hideFromSearchUpdateBodySchema,
  loginBodySchema,
  nameUpdateBodySchema,
  newPasswordLengthReason,
  nickIssue,
  nickUpdateBodySchema,
  passwordForgotBodySchema,
  passwordResetBodySchema,
  registerBodySchema,
  safeNextPath,
  timeZoneBodySchema,
  type AccountDeleted,
  type AccountDeletionBody,
  type EmailChangeAccepted,
  type EmailChangeBody,
  type EmailChangeCancelled,
  type HideFromSearchUpdateBody,
  type LoginBody,
  type NameUpdateBody,
  type NewPasswordLengthReason,
  type NickIssue,
  type NickUpdateBody,
  type PasswordForgotBody,
  type PasswordResetBody,
  type RegisterBody,
  type TimeZoneBody,
} from "./auth";

export { rateLimitedError, rateLimitedParams } from "./rate-limit";

export {
  USER_SEARCH_LIMIT,
  USER_SEARCH_QUERY_MAX,
  userSearchCardSchema,
  userSearchDataSchema,
  userSearchQuerySchema,
  type UserSearchCard,
  type UserSearchData,
  type UserSearchQuery,
} from "./search";

export { AUTHOR_EMAIL, AUTHOR_MAILTO, PRODUCT_NAME, authorMailto } from "./brand";

export {
  APP_PLATFORMS,
  APP_VERSION_PATTERN,
  APP_VERSION_POLICY,
  APP_VERSION_STATUSES,
  DEFAULT_APP_VERSION,
  appVersionDataSchema,
  appVersionPolicySchema,
  appVersionStatus,
  compareAppVersions,
  parseAppVersionPolicy,
  type AppPlatform,
  type AppVersionData,
  type AppVersionPolicy,
  type AppVersionStatus,
} from "./app-version";

export { textLength } from "./text";

export {
  SUBSCRIBE_OUTCOMES,
  SUBSCRIPTION_REMOVAL_OUTCOMES,
  subscribeDataSchema,
  subscribeOutcomeSchema,
  subscriptionRemovalDataSchema,
  subscriptionRemovalOutcomeSchema,
  type SubscribeData,
  type SubscribeOutcome,
  type SubscriptionRemovalData,
  type SubscriptionRemovalOutcome,
} from "./subscription";

export {
  FRIEND_ACCEPT_OUTCOMES,
  FRIEND_CANCEL_OUTCOMES,
  FRIEND_INVITE_OUTCOMES,
  FRIEND_REJECT_OUTCOMES,
  FRIEND_REMOVE_OUTCOMES,
  PROFILE_RELATIONSHIPS,
  friendAcceptDataSchema,
  friendAcceptOutcomeSchema,
  friendCancelDataSchema,
  friendCancelOutcomeSchema,
  friendInviteDataSchema,
  friendInviteOutcomeSchema,
  friendRejectDataSchema,
  friendRejectOutcomeSchema,
  friendRemoveDataSchema,
  friendRemoveOutcomeSchema,
  profileInviteCooldownSchema,
  profileRelationshipSchema,
  type FriendAcceptData,
  type FriendAcceptOutcome,
  type FriendCancelData,
  type FriendCancelOutcome,
  type FriendInviteData,
  type FriendInviteOutcome,
  type FriendRejectData,
  type FriendRejectOutcome,
  type FriendRemoveData,
  type FriendRemoveOutcome,
  type ProfileInviteCooldown,
  type ProfileRelationship,
} from "./friendship";

export {
  BLOCK_OUTCOMES,
  UNBLOCK_OUTCOMES,
  blockDataSchema,
  blockOutcomeSchema,
  blockedCardSchema,
  blockedListQuerySchema,
  blockedPageSchema,
  unblockDataSchema,
  unblockOutcomeSchema,
  type BlockData,
  type BlockOutcome,
  type BlockedCard,
  type BlockedListQuery,
  type BlockedPage,
  type UnblockData,
  type UnblockOutcome,
} from "./block";

export {
  INVITE_LINK_ACCEPT_OUTCOMES,
  INVITE_LINK_STATES,
  inviteLinkAcceptDataSchema,
  inviteLinkAcceptOutcomeSchema,
  inviteLinkDataSchema,
  inviteLinkInviterSchema,
  inviteLinkPreviewSchema,
  inviteLinkStateSchema,
  type InviteLinkAcceptData,
  type InviteLinkAcceptOutcome,
  type InviteLinkData,
  type InviteLinkInviter,
  type InviteLinkPreview,
  type InviteLinkState,
} from "./invite-link";

export {
  CIRCLE_PAGE_SIZE,
  circleCardSchema,
  circleInvitesDataSchema,
  circleInvitesQuerySchema,
  circleListQuerySchema,
  circlePageSchema,
  type CircleCard,
  type CircleInvitesData,
  type CircleInvitesQuery,
  type CircleListQuery,
  type CirclePage,
} from "./circle";

export {
  DEFAULT_QUANTITY,
  GIFT_DESCRIPTION_MAX,
  GIFT_LINK_URL_MAX,
  GIFT_PRICE_AMOUNT_MAX,
  GIFT_TAG_TEXT_MAX,
  GIFT_TAGS_MAX,
  GIFT_TITLE_MAX,
  giftInputSchema,
  isCalendarDay,
  giftReserveBodySchema,
  giftRestoreSchema,
  giftTagInputSchema,
  giftUpdateSchema,
  giftVisibilityPreviewQuerySchema,
  giftVisibilityPreviewSchema,
  reservationActionBodySchema,
  reservationCardSchema,
  reservationListSchema,
  type GiftInput,
  type GiftInputDraft,
  type GiftReserveBody,
  type GiftRestore,
  type GiftTagInput,
  type GiftUpdate,
  type GiftVisibilityPreview,
  type GiftVisibilityPreviewQuery,
  type ReservationActionBody,
  type ReservationCard,
  type ReservationList,
} from "./gift";

export {
  EDITORIAL_DESCRIPTION_MAX,
  EDITORIAL_LINK_URL_MAX,
  EDITORIAL_TITLE_MAX,
  TRANSLATION_STATES,
  editorialCollectionAdminDetailSchema,
  editorialCollectionAdminSummarySchema,
  editorialCollectionDetailSchema,
  editorialCollectionInputSchema,
  editorialCollectionListSchema,
  editorialCollectionSummarySchema,
  editorialItemAdminSchema,
  editorialItemDetailSchema,
  editorialItemInputSchema,
  editorialItemOrderSchema,
  editorialItemSchema,
  editorialTranslationInputSchema,
  editorialTranslationSchema,
  editorialTranslationsInputSchema,
  translationStatusSchema,
  type EditorialCollectionAdminDetail,
  type EditorialCollectionAdminSummary,
  type EditorialCollectionDetail,
  type EditorialCollectionInput,
  type EditorialCollectionList,
  type EditorialCollectionSummary,
  type EditorialItem,
  type EditorialItemAdmin,
  type EditorialItemDetail,
  type EditorialItemInput,
  type EditorialItemOrder,
  type EditorialTranslation,
  type EditorialTranslationInput,
  type TranslationState,
  type TranslationStatus,
} from "./collection";

export {
  isWishVisibleToEveryone,
  type GiftVisibilityValue,
  type WishVisibleToEveryone,
} from "./visibility";

export {
  TAG_LABEL_MAX,
  TAG_SLUG_MAX,
  customTagApprovalSchema,
  customTagQueueItemSchema,
  customTagRejectionSchema,
  tagCatalogItemSchema,
  tagCatalogSchema,
  tagDeletionSchema,
  tagLabelsSchema,
  tagSlugSchema,
  type CustomTagApproval,
  type CustomTagQueueItem,
  type CustomTagRejection,
  type TagDeletion,
  type TagCatalog,
  type TagCatalogItem,
  type TagLabels,
} from "./tag";

export { type DetailViewer } from "./detail-viewer";

export {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  compareForSort,
  formatDate,
  formatDay,
  formatPrice,
  getMessages,
  negotiateLocale,
  normalizeForSearch,
  notificationChangedFields,
  notificationDetails,
  notificationEmailSubject,
  notificationText,
  preferredFromAcceptLanguage,
  type Messages,
  type SupportedLocale,
} from "./i18n/index";

export * from "./notifications";
export * from "./contacts";
