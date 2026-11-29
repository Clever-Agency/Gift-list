import { View } from "@tamagui/core";
import { YStack } from "@tamagui/stacks";
import type { ReactNode } from "react";
import { Lock } from "./icons";
import { PHOTO_MARK_SIZE } from "./photo-placeholder";
import { useThemeColor } from "./theme-color";
import { SCRIM_OPACITY } from "./tokens";

export type PhotoOverlayProps = {
  /**
   * The translated word for the screen reader, e.g. «Забронировано». Without it the
   * layer is decoration: `aria-hidden`, no role, no name.
   */
  label?: string;
  /** The glyph in the middle; the lock of v8 by default. */
  icon?: ReactNode;
  testID?: string;
};

/**
 * The v8 mark over a photo (`DESIGN.md` → PhotoOverlay, D-77): a 40 % dark scrim on
 * the whole plate and one glyph in the middle — a lock by default, the size of the
 * moon placeholder (`PHOTO_MARK_SIZE`), so «Забронирован» and «нет фото» weigh the
 * same. The status word is passed translated; colour alone never carries meaning.
 *
 * The parent positions the overlay: it fills the box it is put in (`absolute`, all
 * sides 0) and lets presses through, so the card under it still opens. The glyph is
 * `switch-thumb` — the one token that stays light in both themes, because the scrim
 * under it is dark in both.
 */
export function PhotoOverlay({ label, icon, testID }: PhotoOverlayProps) {
  const ink = useThemeColor("switch-thumb");

  return (
    <YStack
      testID={testID}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      position="absolute"
      top={0}
      right={0}
      bottom={0}
      left={0}
      alignItems="center"
      justifyContent="center"
      pointerEvents="none"
    >
      <View
        testID={testID ? `${testID}-scrim` : undefined}
        position="absolute"
        top={0}
        right={0}
        bottom={0}
        left={0}
        backgroundColor="$scrim"
        opacity={SCRIM_OPACITY}
      />
      {icon ?? <Lock size={PHOTO_MARK_SIZE} color={ink} />}
    </YStack>
  );
}

PhotoOverlay.displayName = "PhotoOverlay";
