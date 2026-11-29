import { spacing } from "./tokens";

export type AvatarSize = "sm" | "md" | "lg";

/** `online` — в сети, `busy` — занят, `offline` — не в сети (`DESIGN.md` → Avatar). */
export type AvatarStatus = "online" | "busy" | "offline";

/** `DESIGN.md` → spacing `avatar-sm` / `avatar-md` / `avatar-lg`. */
export const AVATAR_EDGES = {
  sm: spacing["avatar-sm"],
  md: spacing["avatar-md"],
  lg: spacing["avatar-lg"],
} as const;

export const AVATAR_DOT_EDGES = { sm: 8, md: 10, lg: 14 } as const;

/**
 * The contrast ring of `DESIGN.md` → Avatar: 1 px `border-strong` outside and 1 px
 * `surface` inside, 2 px together. The ring is drawn inside the circle, so the
 * avatar keeps the size of its spacing token and never shifts a row.
 */
export const AVATAR_RING_WIDTH = 1;

/** The fallback glyph size when the name leaves no initials (an emoji-only or empty name). */
export const AVATAR_SYMBOL_EDGES = { sm: 16, md: 20, lg: 28 } as const;

export const AVATAR_STATUS_COLORS = {
  online: "$status-open",
  busy: "$primary",
  offline: "$muted-foreground",
} as const;

/**
 * The first letters of up to two words of the name: «Анна Ковалёва» → «АК».
 *
 * Only letters and digits become initials: a leading emoji, a punctuation-only
 * word or an empty name gives no letter, so the component falls back to the user
 * glyph instead of an empty circle. Surrogate pairs are read as one code point.
 */
export function avatarInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return words
    .slice(0, 2)
    .map(firstLetter)
    .join("")
    .toUpperCase();
}

function firstLetter(word: string): string {
  const letter = Array.from(word).find(function isLetter(char) {
    return LETTER_OR_DIGIT.test(char);
  });
  return letter ?? "";
}

const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;

export type AvatarProps = {
  /**
   * The person's name: the accessible name and the source of the initials. A name
   * without letters (an emoji or an empty string) falls back to the user glyph.
   */
  name: string;
  /** The photo; without it (or when it fails to load) the initials fall back in. */
  photoUrl?: string | null;
  size?: AvatarSize;
  /** A dot on the lower edge: «в сети» / «занят» / «не в сети». */
  status?: AvatarStatus;
  /**
   * The translated word for the status, e.g. «в сети». The dot alone is colour, so
   * the meaning goes into the accessible name: «Анна Ковалёва, в сети».
   */
  statusLabel?: string;
  /**
   * The avatar is a picture of the person next to their written name: hide it from
   * screen readers so the name is not read twice.
   */
  decorative?: boolean;
  testID?: string;
};
