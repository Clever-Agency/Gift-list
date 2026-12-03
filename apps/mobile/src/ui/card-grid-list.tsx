import { CARD_GRID_TEMPLATE, XStack } from "@gift-list/ui";
import type { CardGridListProps } from "@/ui/card-grid-list.types";

export type { CardGridListProps } from "@/ui/card-grid-list.types";

/**
 * `DESIGN.md` → Layout → columns (D-84 п. 18): the one card grid of the app —
 * `role="list"`, and on the web a real CSS grid. The columns are a Tamagui media
 * clause (two, three from the `expanded` breakpoint), each track is
 * `minmax(0, 1fr)`, and every card fills its cell (`width: "100%"`). No pixel width
 * is computed in JS, so a resize can never make the last card of a row jump: the
 * browser lays the grid out once per media switch.
 *
 * The phone half is `card-grid-list.native.tsx`: the same element, a wrapping row
 * whose cards take the width `useCardGrid` counts there.
 */
export function CardGridList({ children, label, alignStart, testID }: CardGridListProps) {
  return (
    <XStack
      role="list"
      aria-label={label}
      testID={testID}
      display="grid"
      gridTemplateColumns={CARD_GRID_TEMPLATE}
      alignItems={alignStart ? "start" : undefined}
      gap="$grid-gap"
      minWidth={0}
    >
      {children}
    </XStack>
  );
}

CardGridList.displayName = "CardGridList";
