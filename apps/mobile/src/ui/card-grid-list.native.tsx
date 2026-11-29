import { XStack } from "@gift-list/ui";
import type { CardGridListProps } from "@/ui/card-grid-list.types";

export type { CardGridListProps } from "@/ui/card-grid-list.types";

/**
 * The phone half of the app's card grid: the cards wrap in a row with `grid-gap`
 * between them and take the pixel width `useCardGrid` counts from the window
 * (`card-grid.ts`). The web half `card-grid-list.tsx` is a CSS grid instead, so it
 * needs no width at all.
 */
export function CardGridList({ children, label, alignStart, testID }: CardGridListProps) {
  return (
    <XStack
      role="list"
      aria-label={label}
      testID={testID}
      flexWrap="wrap"
      alignItems={alignStart ? "flex-start" : undefined}
      gap="$grid-gap"
    >
      {children}
    </XStack>
  );
}

CardGridList.displayName = "CardGridList";
