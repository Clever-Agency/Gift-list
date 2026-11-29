import {
  GIFT_TAG_TEXT_MAX,
  GIFT_TAGS_MAX,
  textLength,
  type GiftCard,
} from "@gift-list/contracts";
import type { GiftFormValues } from "@/ui/gift-form";
import type { GiftFormTag } from "@/ui/gift-form-tags";

/**
 * `EXPERIENCE.md` → Flow 17 / Flow 19, D-75: the round heart opens the new-wish
 * form prefilled from its source. The `from` query names the source; an idea
 * also carries `collectionId`, because the idea endpoint is addressed by the
 * pair (collection, idea) and the heart always sits where the collection is
 * already known.
 *
 * `/gifts/new?from=collection-item:<itemId>&collectionId=<collectionId>`
 * `/gifts/new?from=gift:<id>` (a public link list adds `&listToken=<token>`)
 */
export type GiftFormSource =
  | { kind: "collection-item"; id: string }
  | { kind: "gift"; id: string };

/**
 * A malformed or unknown `from` is no source at all: the form opens empty
 * rather than guessing (the same choice as an unavailable source in
 * `EXPERIENCE.md` → Flow 19).
 */
export function parseGiftFormSource(
  value: string | undefined,
): GiftFormSource | null {
  if (!value) return null;
  const [kind, id, ...rest] = value.split(":");
  if (rest.length > 0 || !id) return null;
  if (kind === "collection-item" || kind === "gift") return { kind, id };
  return null;
}

/**
 * The address this screen returns to after login: the same source comes back,
 * so the form opens prefilled on the second attempt too.
 */
export function newGiftSourcePath(
  from: string | undefined,
  collectionId: string | undefined,
  listToken?: string | undefined,
): string {
  if (!from) return "/gifts/new";
  const query = [`from=${encodeURIComponent(from)}`];
  if (collectionId) query.push(`collectionId=${encodeURIComponent(collectionId)}`);
  // A wish of a public link list is read through the link token; the return
  // path after login keeps it, so the form can read the source again.
  if (listToken) query.push(`listToken=${encodeURIComponent(listToken)}`);
  return `/gifts/new?${query.join("&")}`;
}

/** The fields every prefill source carries: an idea and a wish both fit. */
export type GiftFormSourceFields = Pick<
  GiftCard,
  "title" | "description" | "linkUrl" | "priceAmount" | "priceCurrency" | "tags"
>;

export type GiftFormPrefill = {
  /** What the form opens with; visibility, quantity and the archive date keep their defaults. */
  initialValues: Partial<GiftFormValues>;
  /** The source had more than five tags or a custom tag over the 20-character limit. */
  tagsTrimmed: boolean;
};

/**
 * D-75 / AD-22: the form takes the fields the viewer already sees — the title,
 * the note, the link, the price with its currency and the tags. Reservation
 * facts are never part of a source, so nothing else can leak into the draft.
 *
 * Tags follow the wish limits (5 tags, 20 characters): extra tags are dropped
 * and the screen explains why. Only custom text is measured: a fixed tag
 * travels as its `catalogId`, and its label is server data, exactly as
 * `giftTagsIssue` treats an older catalogue label.
 */
export function giftFormPrefill(source: GiftFormSourceFields): GiftFormPrefill {
  const tags = sourceTags(source.tags);
  return {
    tagsTrimmed: tags.trimmed,
    initialValues: {
      title: source.title,
      description: source.description,
      link: source.linkUrl,
      priceAmount: source.priceAmount,
      priceCurrency: source.priceCurrency,
      tags: tags.tags,
    },
  };
}

function sourceTags(
  tags: readonly { catalogId: string | null; label: string }[],
): { tags: GiftFormTag[]; trimmed: boolean } {
  const selected: GiftFormTag[] = [];
  let trimmed = false;
  for (const tag of tags) {
    if (selected.length >= GIFT_TAGS_MAX) {
      trimmed = true;
      break;
    }
    if (tag.catalogId !== null) {
      selected.push({ catalogId: tag.catalogId, label: tag.label });
      continue;
    }
    const text = tag.label.trim();
    if (text === "" || textLength(text) > GIFT_TAG_TEXT_MAX) {
      trimmed = true;
      continue;
    }
    selected.push({ text });
  }
  return { tags: selected, trimmed };
}
