import type { EditorialCollectionDetail } from "@gift-list/contracts";

/**
 * D-70 (CLE-152, П4.3): the home «Подборки» block is a preview, not the whole
 * catalogue — the rest lives behind «Все подборки» → `/collections`.
 */
export const HOME_COLLECTIONS_LIMIT = 6;

/**
 * D-70: «Идеи для вас» are the newest ideas of the published collections. The
 * collections list already comes newest publication first, so the first few of it
 * are the newest ones; one collection never fills the whole block.
 */
export const HOME_IDEA_COLLECTIONS = 3;

/** Ideas taken from one collection: the editor put them first on purpose. */
export const HOME_IDEAS_PER_COLLECTION = 2;

/** The home «Идеи для вас» shows at most this many cards. */
export const HOME_IDEAS_LIMIT = 6;

/** One card of «Идеи для вас»: the idea page and the heart need both ids. */
export type HomeIdea = {
  readonly id: string;
  readonly collectionId: string;
  readonly title: string;
  readonly description: string | null;
  readonly imageUrl: string | null;
};

/**
 * Builds the home feed from the details of the newest published collections.
 *
 * The server has already filtered drafts and future publications, so this helper
 * only shapes the preview: the first {@link HOME_IDEAS_PER_COLLECTION} ideas of
 * each collection, in their editor order, at most {@link HOME_IDEAS_LIMIT} cards.
 * An idea stores no publication date of its own (AD-22), so «новые» means «из
 * самых новых подборок», without a migration or a popularity counter (D-70).
 */
export function homeIdeas(
  details: readonly EditorialCollectionDetail[],
): HomeIdea[] {
  const ideas: HomeIdea[] = [];

  for (const collection of details) {
    for (const item of collection.items.slice(0, HOME_IDEAS_PER_COLLECTION)) {
      if (ideas.length >= HOME_IDEAS_LIMIT) return ideas;
      ideas.push({
        id: item.id,
        collectionId: collection.id,
        title: item.title,
        description: item.description,
        imageUrl: item.imageUrl,
      });
    }
  }

  return ideas;
}

/**
 * «Привет, {имя}» greets with the first word of the stored name: a full name
 * would make the heading wrap on a phone for no reason. A name that starts with
 * an emoji keeps it, and an empty name is left to the caller (the screen falls
 * back to the nick).
 */
export function greetingName(fullName: string): string {
  const trimmed = fullName.trim();
  if (trimmed === "") return "";
  const [first] = trimmed.split(/\s+/u);
  return first ?? trimmed;
}
