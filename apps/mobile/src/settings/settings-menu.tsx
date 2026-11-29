import {
  ChevronRight,
  linkReset,
  Pressable,
  ringInset,
  spacing,
  Text,
  useThemeColor,
  XStack,
  YStack,
} from "@gift-list/ui";

/**
 * One row of the settings hub (`EXPERIENCE.md` → Настройки: «Пять строк-пунктов
 * с шевроном»). A row opens either another page (`href`) or a system handler
 * (`onPress`, the `mailto:` row of the support), and the last row is the
 * destructive «Выйти» after a separator.
 */
export type SettingsMenuItem = {
  /** Stable key of the row, also the tail of its `testID`. */
  key: string;
  label: string;
  /** A second line under the label, when a row needs one. */
  hint?: string;
  /**
   * Address of the page the row opens. On the web the row is a real `<a href>`,
   * so «открыть в новой вкладке» works; the phone takes `onPress`.
   */
  href?: string;
  /**
   * The click handler. For an `href` row the screen passes `pressLink(href)`:
   * a plain left click goes through the router without reloading the SPA, a
   * modified click stays with the browser (`src/navigation/link-press.ts`).
   */
  onPress?: (event?: unknown) => void;
  /** The row is a link that is not a page of the app (the support `mailto:`). */
  external?: boolean;
  /** Coral label, last row, after the divider (`docs/ui-rules.md` §3). */
  destructive?: boolean;
  /** The action is in flight: the row keeps its place and sends nothing more. */
  disabled?: boolean;
};

export type SettingsMenuProps = {
  items: SettingsMenuItem[];
  testID?: string;
};

/**
 * The hub list of «Настройки» (CLE-152, D-72). The card clips its rounded
 * corners and every row is a pressable with the focus ring, so the card keeps
 * the `ringInset` padding (`docs/ui-rules.md` §1). A row with `href` is a real
 * anchor on the web and gets the shared link reset — no underline and no browser
 * link colour (§12). The chevron is decorative: the row is announced by its
 * label, not by the mark of «another page».
 *
 * The component owns no route and no text: the screen hands in the rows, so the
 * stories and the tests render it without a router or a session.
 */
export function SettingsMenu({ items, testID = "settings-menu" }: SettingsMenuProps) {
  const ink = useThemeColor("muted-foreground");

  return (
    <YStack
      testID={testID}
      width="100%"
      borderWidth={1}
      borderColor="$border"
      borderRadius="$md"
      backgroundColor="$surface"
      overflow="hidden"
      padding={ringInset}
    >
      {items.map(function renderItem(item, index) {
        const last = index === items.length - 1;
        const anchor = item.href === undefined ? {} : { href: item.href };
        const role = item.href !== undefined || item.external ? "link" : "button";
        return (
          <Pressable
            key={item.key}
            testID={`${testID}-${item.key}`}
            {...anchor}
            render={item.href === undefined ? undefined : "a"}
            role={role}
            {...(item.href === undefined ? {} : linkReset)}
            disabled={item.disabled}
            onPress={item.onPress}
            width="100%"
            minHeight="$row-height"
            justifyContent="center"
            paddingHorizontal="$3"
            paddingVertical={12}
            borderBottomWidth={last ? 0 : 1}
            borderTopWidth={item.destructive ? 1 : 0}
            borderColor="$border"
          >
            <XStack alignItems="center" justifyContent="space-between" gap="$3">
              <YStack flexShrink={1} gap="$1">
                <Text kind="button" tone={item.destructive ? "destructive" : "primary"}>
                  {item.label}
                </Text>
                {item.hint ? (
                  <Text kind="caption" tone="muted">
                    {item.hint}
                  </Text>
                ) : null}
              </YStack>
              {item.destructive ? null : (
                <ChevronRight size={spacing["icon-small"]} color={ink} />
              )}
            </XStack>
          </Pressable>
        );
      })}
    </YStack>
  );
}

SettingsMenu.displayName = "SettingsMenu";
