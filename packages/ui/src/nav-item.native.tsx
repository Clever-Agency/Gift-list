import { XStack } from "@tamagui/stacks";
import { cloneElement, isValidElement, type ReactNode } from "react";
import { Badge } from "./badge";
import type { NavItemProps } from "./nav-item";
import { Pressable } from "./pressable";
import { Text } from "./text";
import { useThemeColor } from "./theme-color";

/** The icon keeps the section colour of the item in both themes. */
function tintIcon(icon: ReactNode, color: string): ReactNode {
  if (!isValidElement<{ color?: string }>(icon)) return icon;
  return cloneElement(icon, { color });
}

/**
 * The phone half of `NavItem` (`DESIGN.md` → Навигация приложения, D-69): the
 * same tab and side layouts as `nav-item.tsx`, drawn with a `Pressable` because a
 * phone has no anchor. A tab is icon only and announced as `role="tab"` with
 * `selected`; its name and the badge count are the accessible label
 * («Сообщество, 2 запроса»). There is no 3 px strip in either variant: the
 * current section is a `muted` fill.
 */
export function NavItem({
  label,
  secondary,
  icon,
  badge,
  selected,
  isFocused,
  variant = "tab",
  onPress,
  testID,
}: NavItemProps) {
  const active = selected || Boolean(isFocused);
  const tab = variant === "tab";
  const accessibleName =
    secondary ?? (badge !== undefined && badge > 0 ? `${label}, ${badge}` : label);
  const iconColor = useThemeColor(active ? "primary" : tab ? "muted-foreground" : "foreground");
  const tinted = tintIcon(icon, iconColor);
  const badgeNode = <Badge count={badge ?? 0} testID={testID ? `${testID}-badge` : undefined} />;

  return (
    <Pressable
      role={tab ? "tab" : "link"}
      accessibilityState={tab ? { selected: active } : undefined}
      accessibilityLabel={accessibleName}
      onPress={onPress}
      testID={testID}
      flexDirection="row"
      alignItems="center"
      justifyContent="center"
      gap={tab ? "$1" : "$3"}
      minHeight={tab ? "$tab-bar" : "$touch-target"}
      flex={tab ? 1 : undefined}
      paddingHorizontal={tab ? "$1" : 12}
      paddingVertical={tab ? undefined : 10}
      borderRadius={tab ? undefined : "$md"}
      backgroundColor={active ? "$muted" : "transparent hover:$muted"}
    >
      {tab ? (
        <XStack alignItems="center" justifyContent="center" gap="$1">
          {tinted}
          {badgeNode}
        </XStack>
      ) : (
        <>
          {tinted}
          <Text
            kind="label"
            tone={active ? "primary" : "default"}
            fontWeight={active ? "600" : undefined}
            flex={1}
            numberOfLines={1}
          >
            {label}
          </Text>
          {badgeNode}
        </>
      )}
    </Pressable>
  );
}

NavItem.displayName = "NavItem";
