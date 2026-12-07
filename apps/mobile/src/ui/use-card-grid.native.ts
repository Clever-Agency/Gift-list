import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cardGrid, type CardGridPlacement } from "@/ui/card-grid";

/**
 * On Android and iOS the cards wrap in a row (`CardGridList`), so a card still needs
 * a pixel width: `cardGrid` counts the columns and the width from the window minus the
 * safe-area insets. The web sibling `use-card-grid.ts` hands `"100%"` instead, because
 * there the cards fill the cells of a CSS grid.
 */
export function useCardGrid(): CardGridPlacement {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return { cardWidth: cardGrid(width, insets).cardWidth };
}
