import { XStack } from "@tamagui/stacks";
import { CARD_GRID_TEMPLATE } from "./grid";
import type { LoadingCardsProps } from "./loading-cards.types";
import { WishCardSkeleton } from "./skeleton";

export type { LoadingCardsProps } from "./loading-cards.types";

/**
 * One skeleton fills the whole column: a form or a detail page shows a single card,
 * not the first cell of the two-column wishlist grid.
 */
const SINGLE_COLUMN = "minmax(0, 1fr)";

/**
 * The one card-skeleton loading state of the app: a named busy region instead of
 * anonymous grey boxes for assistive tech. It is rendered inside the page's own
 * `PageScroll`/`PageContainer`, so it never introduces another scroller.
 *
 * On the web the skeletons stand in the same CSS grid as the cards themselves
 * (`DESIGN.md` → Layout → columns, D-84 п. 18): the columns are the media clauses of
 * `CARD_GRID_TEMPLATE` and a skeleton fills its cell, so the loading list has the same
 * column count as the loaded one at every width, without a pixel width from JS. The
 * phone half is `loading-cards.native.tsx`: a wrapping row of skeletons.
 */
export function LoadingCards({ label, testID = "loading-cards", width, count = 3 }: LoadingCardsProps) {
  const cards = Array.from({ length: count }, function cardKey(_, index) {
    return index;
  });
  // One skeleton means one card on the whole width of the column (a form or a detail
  // page), not the first cell of the two-column grid.
  const single = count === 1;

  return (
    <XStack
      testID={testID}
      role="status"
      display="grid"
      gridTemplateColumns={single ? SINGLE_COLUMN : CARD_GRID_TEMPLATE}
      gap="$grid-gap"
      accessible
      aria-busy
      aria-label={label}
    >
      {cards.map(function renderSkeleton(key) {
        return <WishCardSkeleton key={key} testID="wish-card-skeleton" width={width} />;
      })}
    </XStack>
  );
}

LoadingCards.displayName = "LoadingCards";
