import { View } from "@tamagui/core";
import { Pressable } from "./pressable";
import type { NavTabsProps } from "./nav-tabs";
import { Text } from "./text";

/**
 * The phone half of `NavTabs` (`DESIGN.md` → NavTabs): the same section row drawn
 * with `Pressable`s, because a phone has no anchor. The current section keeps the
 * `$muted` fill and weight 600 and is announced as selected; the screen navigates
 * through `onSelect`. The count sits right of the label in the same row.
 */
export function NavTabs({ label, items, activeKey, onSelect, testID }: NavTabsProps) {
  return (
    <View
      accessibilityLabel={label}
      testID={testID}
      display="flex"
      flexDirection="row"
      flexWrap="wrap"
      alignItems="center"
      gap="$1"
    >
      {items.map(function renderItem(item) {
        const active = item.key === activeKey;
        return (
          <Pressable
            key={item.key}
            role="link"
            accessibilityState={{ selected: active }}
            onPress={function selectItem(event?: unknown) {
              onSelect?.(item, event);
            }}
            testID={testID === undefined ? undefined : `${testID}-${item.key}`}
            display="flex"
            flexDirection="row"
            alignItems="center"
            gap="$1"
            minHeight="$touch-target"
            maxWidth="100%"
            paddingHorizontal="$3"
            borderRadius="$md"
            backgroundColor={active ? "$muted" : "transparent hover:$muted"}
          >
            <Text kind="label" fontWeight={active ? "600" : "500"} numberOfLines={1}>
              {item.label}
            </Text>
            {item.count === undefined ? null : (
              <Text kind="label" tone="muted" numberOfLines={1}>
                {`(${item.count})`}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

NavTabs.displayName = "NavTabs";
