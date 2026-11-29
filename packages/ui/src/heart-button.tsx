import { View, styled } from "@tamagui/core";
import { forwardRef, type ComponentRef } from "react";
import { Heart } from "./icons";
import { Pressable } from "./pressable";
import { spacing } from "./tokens";
import { useThemeColor } from "./theme-color";

/**
 * The round plate of the button: a translucent `surface` disc with the card shadow,
 * so the heart reads on any photo in both themes. It is a separate layer under the
 * glyph, because an opacity on the whole button would dim the heart as well.
 */
const Plate = styled(View, {
  name: "GLHeartButtonPlate",
  position: "absolute",
  top: 0,
  right: 0,
  bottom: 0,
  left: 0,
  borderRadius: "$full",
  backgroundColor: "$surface",
  // 90 % at rest, fully opaque when the pointer is over the button.
  opacity: "0.9 group-hover:1",
  boxShadow: "$shadow-card",
  pointerEvents: "none",
});

export type HeartButtonProps = {
  /**
   * The accessible name, already translated: e.g. «Добавить в мой вишлист» — the
   * heart itself is only the picture. Never an empty string: an icon-only control
   * without a name is not reachable by a screen reader.
   */
  label: string;
  /** Opens the prefilled wish form; the heart keeps no filled state (D-75). */
  onPress?: () => void;
  /**
   * A navigation target: on the web the root becomes a real `<a href>`, so «в новой
   * вкладке» works like any link. On a phone the caller hands navigation to the
   * router through `onPress`.
   */
  href?: string;
  testID?: string;
};

/**
 * The round heart of v8 (`DESIGN.md` → HeartButton, D-75): a 44 × 44 control that a
 * photo card positions over its own picture (the component itself is not pinned to a
 * corner). The `Heart` glyph draws at `icon-inline` over a translucent `surface`
 * plate with the card shadow; hover makes the plate opaque, press dims the target to
 * 90 %, and the focus ring (`$ring`, 2 px, offset 2 px) sits outside the plate, so
 * keyboard focus stays visible over a photo.
 *
 * The button is the Tamagui group of the plate: the whole 44 px target answers the
 * pointer, not only the drawn disc. The filled heart is not a state of the button —
 * a wish has no «saved» mark to keep (D-75).
 */
export const HeartButton = forwardRef<ComponentRef<typeof Pressable>, HeartButtonProps>(
  function HeartButton({ label, onPress, href, testID }, ref) {
    // Tamagui's `View` props type has no `href`; the attribute is spread past it and
    // `render="a"` turns the root into the element that takes it (as `WishCard`).
    const anchor = href === undefined ? {} : { href };
    const ink = useThemeColor("foreground");

    return (
      <Pressable
        ref={ref}
        {...anchor}
        render={href === undefined ? undefined : "a"}
        role={href === undefined ? undefined : "link"}
        aria-label={label}
        onPress={onPress}
        width="$touch-target"
        height="$touch-target"
        minWidth="$touch-target"
        minHeight="$touch-target"
        borderRadius="$full"
        alignItems="center"
        justifyContent="center"
        // The plate paints the hover; the general `$muted` fill would sit under it
        // and tint the translucent disc.
        hoverFill={false}
        group
        testID={testID}
      >
        <Plate testID={testID ? `${testID}-plate` : undefined} />
        <Heart size={spacing["icon-inline"]} color={ink} />
      </Pressable>
    );
  },
);

HeartButton.displayName = "HeartButton";
