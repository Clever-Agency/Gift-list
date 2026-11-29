import { View } from "@tamagui/core";
import {
  avatarInitials,
  AVATAR_DOT_EDGES,
  AVATAR_EDGES,
  AVATAR_RING_WIDTH,
  AVATAR_STATUS_COLORS,
  AVATAR_SYMBOL_EDGES,
  type AvatarProps,
} from "./avatar.types";
import { User } from "./icons";
import { Text } from "./text";
import { useThemeColor } from "./theme-color";

/**
 * The round avatar of v8 (`DESIGN.md` → Avatar): a photo or the initials on `muted`,
 * the sizes of the spacing tokens, a contrast ring and an optional status dot. It is
 * the only round form of the design system besides the switch and the slider thumb.
 *
 * The ring is 2 px, drawn inside the circle: 1 px `border-strong` outside and 1 px
 * `surface` inside, so the avatar keeps its token size and no row shifts. A name
 * without letters (an emoji or an empty string) shows the user glyph instead of an
 * empty plate.
 *
 * Presentational: the name comes from the caller (it is the accessible name), the
 * status word comes translated (`statusLabel`) because colour alone never carries
 * meaning. Web half of the platform pair; the phone takes `avatar.native.tsx`.
 */
export function Avatar({
  name,
  photoUrl,
  size = "md",
  status,
  statusLabel,
  decorative = false,
  testID,
}: AvatarProps) {
  const edge = AVATAR_EDGES[size];
  const dot = AVATAR_DOT_EDGES[size];
  const accessibleName = statusLabel ? `${name}, ${statusLabel}` : name;
  const initials = avatarInitials(name);
  // SVG strokes cannot take a theme token: the bridge gives the plain value of the
  // active theme, as `PhotoPlaceholder` does for the moon.
  const ink = useThemeColor("muted-foreground");

  return (
    <View
      testID={testID}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : accessibleName}
      aria-hidden={decorative ? true : undefined}
      width={edge}
      height={edge}
      flexShrink={0}
      borderRadius="$full"
      borderWidth={AVATAR_RING_WIDTH}
      borderColor="$border-strong"
      padding={AVATAR_RING_WIDTH}
      backgroundColor="$surface"
      position="relative"
    >
      <View
        testID={testID ? `${testID}-frame` : undefined}
        width="100%"
        height="100%"
        borderRadius="$full"
        overflow="hidden"
        backgroundColor="$muted"
        alignItems="center"
        justifyContent="center"
      >
        {photoUrl ? (
          <img
            src={photoUrl}
            alt=""
            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
          />
        ) : initials ? (
          <Text
            kind={size === "sm" ? "caption" : "body-strong"}
            color="$muted-foreground"
            fontSize={size === "lg" ? "$heading" : undefined}
            lineHeight={size === "lg" ? "$heading" : undefined}
            aria-hidden
          >
            {initials}
          </Text>
        ) : (
          // No letters in the name: the person glyph, never an empty circle.
          <User size={AVATAR_SYMBOL_EDGES[size]} color={ink} />
        )}
      </View>
      {status ? (
        <View
          testID={testID ? `${testID}-status` : undefined}
          position="absolute"
          right={0}
          bottom={0}
          width={dot}
          height={dot}
          borderRadius="$full"
          borderWidth={2}
          borderColor="$background"
          backgroundColor={AVATAR_STATUS_COLORS[status]}
          aria-hidden
        />
      ) : null}
    </View>
  );
}

Avatar.displayName = "Avatar";
