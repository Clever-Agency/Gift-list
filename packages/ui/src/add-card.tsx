import { View, styled } from "@tamagui/core";
import { YStack } from "@tamagui/stacks";
import { Plus } from "./icons";
import { linkReset } from "./link-reset";
import { PHOTO_MARK_SIZE } from "./photo-placeholder";
import { Pressable } from "./pressable";
import { Text } from "./text";
import { useThemeColor } from "./theme-color";

/**
 * The whole cell, like the outer card of `WishCard`: the dashed plate carries the
 * frame, the label stands under it on the page background in the title slot.
 */
const Card = styled(View, { name: "GLAddCard", position: "relative" });

/**
 * The 4:5 plate of `WishCard` with a dashed frame instead of a photo: the same
 * radius, so the «+» card sits in a grid of wishes as one of them (D-84).
 */
const Plate = styled(YStack, {
  name: "GLAddCardPlate",
  width: "100%",
  aspectRatio: 4 / 5,
  borderRadius: "$lg",
  borderWidth: 2,
  borderStyle: "dashed",
  borderColor: "$border-strong group-hover:$foreground",
  backgroundColor: "transparent",
  alignItems: "center",
  justifyContent: "center",
});

export type AddCardProps = {
  /** The visible caption under the plate and the accessible name, e.g. «Добавить желание». */
  label: string;
  /**
   * Opens the new-wish form (`/gifts/new`). The press event is the argument when
   * there is one, so a web screen can pass `pressLink(href)`
   * (`apps/mobile/src/navigation/link-press.ts`): a plain left click goes through
   * the router without reloading the SPA, while Ctrl/Cmd/middle click stays with
   * the browser.
   */
  onPress?: (event?: unknown) => void;
  /**
   * A navigation target: on the web the card becomes a real `<a href>`, so it opens
   * in a new tab like any link; the phone takes `onPress` from the router.
   */
  href?: string;
  /** Card width in px, or a CSS size. Defaults to the full width of the parent. */
  width?: number | string;
  /** The card is the `listitem` of the surrounding `role="list"`; `false` for a caller-owned cell. */
  listItem?: boolean;
  testID?: string;
};

/**
 * The «+» card of v8 (`DESIGN.md` → AddCard, D-84): the first card of the owner's
 * wishlist, with the form and the size of `WishCard` — the same 4:5 plate with
 * radius 16, now a 2 px dashed `$border-strong` frame, the `Plus` mark of the photo
 * placeholders in the middle and the caption under the plate in the title slot.
 *
 * The whole card is one target: hover darkens the dashed frame to `$foreground`,
 * press dims it to 90 %, focus draws the ring outside the plate. There is no second
 * «Добавить желание» button — the card is the only way to create a wish (D-84).
 */
export function AddCard({
  label,
  onPress,
  href,
  width,
  listItem = true,
  testID,
}: AddCardProps) {
  // Tamagui's `View` props type has no `href`; the attribute is spread past it and
  // `render="a"` turns the root into the element that takes it (as `WishCard`).
  const anchor = href === undefined ? {} : { href };
  const ink = useThemeColor("muted-foreground");

  return (
    <Card role={listItem ? "listitem" : undefined} width={width} testID={testID}>
      <Pressable
        {...anchor}
        render={href === undefined ? undefined : "a"}
        role={href === undefined ? undefined : "link"}
        aria-label={label}
        onPress={onPress}
        borderRadius="$lg"
        // A real `<a>` with `href` on the web: without the reset the browser paints
        // the link colours and underlines the caption under the plate (p. 25). The
        // pair is empty on a phone.
        {...linkReset}
        // The dashed frame paints the hover; the general `$muted` fill of a
        // pressable would paint a solid block under the transparent plate.
        hoverFill={false}
        group
      >
        <Plate testID={testID ? `${testID}-plate` : undefined}>
          <Plus size={PHOTO_MARK_SIZE} color={ink} />
        </Plate>
        <YStack paddingTop="$2" paddingHorizontal="$1">
          <Text kind="body-strong" tone="muted" numberOfLines={2} textAlign="center">
            {label}
          </Text>
        </YStack>
      </Pressable>
    </Card>
  );
}

AddCard.displayName = "AddCard";
