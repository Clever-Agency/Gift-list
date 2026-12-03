import type { ReactNode } from "react";

export type CardGridListProps = {
  children: ReactNode;
  /**
   * The accessible name of the list, e.g. «Идеи подборки». Without it the list has
   * no name and the screen reader reads only its items.
   */
  label?: string;
  /**
   * Rows start at their own top edge (`align-items: start`) instead of stretching
   * every cell: a grid of cards of different heights — the wishlist and the
   * reservation list — keeps each card the height of its own content.
   */
  alignStart?: boolean;
  testID?: string;
};
