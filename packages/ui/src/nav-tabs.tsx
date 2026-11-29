import { View } from "@tamagui/core";
import { useHoverTransition } from "./hover";
import { focusRing } from "./focus-ring";
import { Text } from "./text";

/** One section link of `NavTabs`: its own address and an optional count. */
export type NavTabItem = {
  key: string;
  /** The visible text. The count in brackets is not part of it. */
  label: string;
  /** The section address; on the web the item is a real `<a href>`. */
  href: string;
  /** The count shown right of the label as `(N)`; `undefined` shows nothing. */
  count?: number;
};

export type NavTabsProps = {
  /** The accessible name of the whole group, e.g. «Разделы сообщества». */
  label: string;
  items: NavTabItem[];
  /** The key of the current section: it gets `aria-current="page"` and the fill. */
  activeKey: string;
  /**
   * A press on the phone. The phone has no anchor, so the screen hands navigation
   * to its router; the web navigates with the real address itself. The press event
   * is the second argument on both platforms, so a web screen can pass
   * `pressLink(item.href)` (`apps/mobile/src/navigation/link-press.ts`): a plain
   * left click goes through the router without reloading the SPA, while
   * Ctrl/Cmd/middle click stays with the browser.
   */
  onSelect?: (item: NavTabItem, event?: unknown) => void;
  testID?: string;
};

/**
 * `DESIGN.md` → NavTabs / Мелкие элементы: the row of section links above a page,
 * e.g. «Друзья (3) · Я подписан (1) · Мои подписчики (2) · Запросы (4) · Поиск».
 * Every item is its own address (`<a href>` on the web, `aria-current="page"` on the
 * current one), so «назад», a bookmark and a link from a letter all work; this is
 * navigation between pages, not a `tablist` inside one page (D-68, D-84).
 *
 * The current section is marked by the `$muted` fill and weight 600 — never by a
 * bottom bar or an underline. The count sits right of the label in the same row,
 * `(N)`, so it never wraps under the text; long lists wrap as a whole on a narrow
 * screen instead of clipping. Each item is at least 44 px tall and keeps the
 * `$ring` focus ring.
 */
export function NavTabs({ label, items, activeKey, onSelect, testID }: NavTabsProps) {
  const transition = useHoverTransition();

  return (
    <View
      render="nav"
      role="navigation"
      aria-label={label}
      testID={testID}
      display="flex"
      flexDirection="row"
      flexWrap="wrap"
      alignItems="center"
      gap="$1"
    >
      {items.map(function renderItem(item) {
        const active = item.key === activeKey;
        function select(event?: unknown) {
          onSelect?.(item, event);
        }
        // Tamagui's `View` props type has no `href`; the attribute is spread past it
        // and `render="a"` turns the root into the element that takes it.
        const anchor = { href: item.href, "aria-current": active ? "page" : undefined };
        return (
          <View
            key={item.key}
            {...anchor}
            render="a"
            onPress={select}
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
            cursor="pointer"
            // A real `<a>`: without it the browser paints the link colours and an
            // underline, and the pressed link flashes red.
            textDecorationLine="none"
            color="inherit"
            opacity="press:0.9"
            transition={transition}
            {...focusRing}
          >
            <Text kind="label" fontWeight={active ? "600" : "500"} numberOfLines={1}>
              {item.label}
            </Text>
            {item.count === undefined ? null : (
              <Text kind="label" tone="muted" numberOfLines={1}>
                {`(${item.count})`}
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

NavTabs.displayName = "NavTabs";
