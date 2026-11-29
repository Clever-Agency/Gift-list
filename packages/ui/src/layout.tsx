import { View, styled } from "@tamagui/core";
import { XStack, YStack, ZStack } from "@tamagui/stacks";
import type { ComponentProps } from "react";
import { StarfieldBackground } from "./starfield/starfield-background";
import type { StarfieldIntensity } from "./starfield/starfield-core";

export { View, XStack, YStack, ZStack };

/** The page background; fills the window. */
const ScreenFrame = styled(YStack, {
  name: "GLScreen",
  flex: 1,
  backgroundColor: "$background",
});

export type ScreenProps = ComponentProps<typeof ScreenFrame> & {
  /**
   * The decorative starfield behind the page (`DESIGN.md` → Звёздный фон,
   * D-87). On by default, because every page is painted by this frame; the
   * internal admin shell passes `false` and stays still.
   */
  starfield?: boolean;
  /** `subtle` dims the field on form screens; `full` is the regular one. */
  starfieldIntensity?: StarfieldIntensity;
};

/**
 * The page frame of every screen — the Expo screens and the Next pages alike
 * (`DESIGN.md` → Звёздный фон). It paints the backdrop, puts the one
 * `StarfieldBackground` under the content and keeps the content in its own
 * positioned layer above it, so the field is visible through every transparent
 * area and never paints over a card, a field or a press.
 *
 * The field lives here rather than in the root layout: the navigator and a
 * screen's own page frame paint an opaque background, so a root-level layer
 * would stay under them. The page frame is the one common place that is above
 * the backdrop and below the content on every route.
 *
 * A form screen passes `starfieldIntensity="subtle"`; the app does it in
 * `AnonymousScreen` (login, registration, reset) and in the wish forms.
 */
export function Screen({
  starfield = true,
  starfieldIntensity = "full",
  children,
  ...rest
}: ScreenProps) {
  return (
    <ScreenFrame {...rest}>
      {starfield ? <StarfieldBackground intensity={starfieldIntensity} /> : null}
      {/* `zIndex: 1`, not `0`: the fixed field is a positioned layer of `z-index: 0`,
          and only a positioned sibling with a higher `z-index` paints above it. */}
      <YStack flex={1} minHeight={0} position="relative" zIndex={1}>
        {children}
      </YStack>
    </ScreenFrame>
  );
}

Screen.displayName = "Screen";

/**
 * The one outer frame of every page: the same `max-wide` width and centring on
 * all screens. A page narrows its own content with `Column` inside this frame,
 * so a form stays `max-form` while the frame itself never changes.
 */
export const PageContainer = styled(YStack, {
  name: "GLPageContainer",
  width: "100%",
  maxWidth: "$max-wide",
  alignSelf: "center",
  flexGrow: 1,
});

/**
 * A centred content column with the page gutter (`DESIGN.md` → spacing:
 * `max-form`, `max-content`, `max-wide`).
 */
export const Column = styled(YStack, {
  name: "GLColumn",
  width: "100%",
  alignSelf: "center",
  paddingHorizontal: "$page-gutter",
  variants: {
    size: {
      form: { maxWidth: "$max-form" },
      content: { maxWidth: "$max-content" },
      wide: { maxWidth: "$max-wide" },
    },
  } as const,
  defaultVariants: { size: "form" },
});
