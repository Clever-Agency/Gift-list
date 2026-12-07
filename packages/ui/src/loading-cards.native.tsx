import { XStack } from "@tamagui/stacks";
import type { LoadingCardsProps } from "./loading-cards.types";
import { WishCardSkeleton } from "./skeleton";

export type { LoadingCardsProps } from "./loading-cards.types";

/**
 * The phone half of the card-skeleton loading state: the skeletons wrap in a row and
 * take the width `useCardGrid` counts for the cards (`card-grid.ts`). The web half
 * `loading-cards.tsx` is a CSS grid, so there a skeleton fills its cell instead.
 */
export function LoadingCards({ label, testID = "loading-cards", width, count = 3 }: LoadingCardsProps) {
  const cards = Array.from({ length: count }, function cardKey(_, index) {
    return index;
  });

  return (
    <XStack
      testID={testID}
      role="status"
      flexWrap="wrap"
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
