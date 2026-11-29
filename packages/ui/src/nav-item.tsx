import { View } from "@tamagui/core";
import { XStack } from "@tamagui/stacks";
import {
  cloneElement,
  forwardRef,
  isValidElement,
  type ComponentRef,
  type ReactNode,
} from "react";
import { Badge } from "./badge";
import { focusRing } from "./focus-ring";
import { useHoverTransition } from "./hover";
import { Text } from "./text";
import { useThemeColor } from "./theme-color";

export type NavItemVariant = "tab" | "side";

export type NavItemProps = {
  /**
   * The section name. A tab has no visible caption any more (D-69): the name is
   * its `aria-label`; a side item draws it as the label.
   */
  label: string;
  /**
   * The full accessible name, e.g. «Сообщество, 2 запроса» with the badge. Without
   * it the name is the label, plus the badge count when there is one.
   */
  secondary?: string;
  /** The section glyph, handed in by the screen (`Home`, `Heart`, …). */
  icon: ReactNode;
  /** The count in the badge; 0 and undefined draw no badge. */
  badge?: number;
  /** The section is the current one. */
  selected: boolean;
  /** `TabTrigger asChild` marks the active route with it; it counts as selected. */
  isFocused?: boolean;
  variant?: NavItemVariant;
  /**
   * The section address. The browser draws a real `<a href>` and the link itself
   * navigates; the phone has no anchor and uses `onPress`.
   */
  href?: string;
  onPress?: (event?: unknown) => void;
  testID?: string;
};

/** The icon keeps the section colour of the item in both themes. */
function tintIcon(icon: ReactNode, color: string): ReactNode {
  if (!isValidElement<{ color?: string }>(icon)) return icon;
  return cloneElement(icon, { color });
}

/**
 * `DESIGN.md` → Навигация приложения, `components.tab-bar` and
 * `components.nav-item`: one item of the bottom tabs or of the side menu.
 * - A tab is **icon only** (D-69): the glyph and, when there is one, the count;
 *   the name stays with the screen reader through `aria-label`, and the current
 *   section is a `muted` fill with the `primary` glyph — no 3 px strip.
 * - A side item is the glyph, the full label and the badge; the current one keeps
 *   the same `muted` fill, weight 600 and the `primary` glyph, and no left strip.
 * Both carry `aria-current` (web) / `selected` (phone), never colour alone.
 *
 * The browser half of the platform pair: the root is a real `<a href>`, so
 * «открыть в новой вкладке» and the context menu work without the router. The
 * phone takes `nav-item.native.tsx` (`Pressable` with `role="tab"`).
 */
export const NavItem = forwardRef<ComponentRef<typeof View>, NavItemProps>(function NavItem(
  {
    label,
    secondary,
    icon,
    badge,
    selected,
    isFocused,
    variant = "tab",
    href,
    onPress,
    testID,
  },
  ref,
) {
  const active = selected || Boolean(isFocused);
  const tab = variant === "tab";
  const transition = useHoverTransition();
  const accessibleName =
    secondary ?? (badge !== undefined && badge > 0 ? `${label}, ${badge}` : label);
  const iconColor = useThemeColor(active ? "primary" : tab ? "muted-foreground" : "foreground");
  const tinted = tintIcon(icon, iconColor);
  const anchor = { href, "aria-current": active ? "page" : undefined };
  const badgeNode = <Badge count={badge ?? 0} testID={testID ? `${testID}-badge` : undefined} />;

  return (
    <View
      ref={ref}
      render="a"
      {...anchor}
      // A tab has no visible caption: without the name the anchor would only be
      // announced by its aria-hidden glyph.
      aria-label={tab ? accessibleName : accessibleName === label ? undefined : accessibleName}
      onPress={onPress}
      testID={testID}
      display="flex"
      flexDirection="row"
      alignItems="center"
      justifyContent="center"
      gap={tab ? "$1" : "$3"}
      minHeight={tab ? "$tab-bar" : "$touch-target"}
      flex={tab ? 1 : undefined}
      paddingHorizontal={tab ? "$1" : 12}
      paddingVertical={tab ? undefined : 10}
      borderRadius={tab ? undefined : "$md"}
      // The current section is a `muted` fill in both navigations (D-69, D-84);
      // the 3 px strips of the old tabs and side items are gone. `$muted`, not
      // the page `$background`, is visible on the page (CLE-129).
      backgroundColor={active ? "$muted" : "transparent hover:$muted"}
      cursor="pointer"
      textDecorationLine="none"
      // The root is a real `<a>`: without it the browser paints the link
      // `:link/:visited/:active` colours (red on press) and any glyph that
      // falls back to `currentColor` turns red. `inherit` keeps the look.
      color="inherit"
      opacity="press:0.9"
      transition={transition}
      {...focusRing}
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
    </View>
  );
});

NavItem.displayName = "NavItem";
