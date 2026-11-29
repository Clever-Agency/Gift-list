import { View } from "@tamagui/core";
import { Image } from "react-native";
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
 * The phone half of `Avatar` (`DESIGN.md` → Avatar): the same circle, contrast ring,
 * photo or initials and status dot as `avatar.tsx`, drawn with React Native's
 * `Image` because the package ships no image library of its own.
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
  // RN has no `currentColor` inheritance: the glyph takes the plain value of the
  // active theme.
  const ink = useThemeColor("muted-foreground");

  return (
    <View
      testID={testID}
      accessibilityRole={decorative ? undefined : "image"}
      accessibilityLabel={decorative ? undefined : accessibleName}
      accessible={!decorative}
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
          <Image
            source={{ uri: photoUrl }}
            accessibilityIgnoresInvertColors
            style={{ width: "100%", height: "100%" }}
            resizeMode="cover"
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
