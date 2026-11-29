import { useMedia, View, styled } from "@tamagui/core";
import { XStack, YStack } from "@tamagui/stacks";
import { forwardRef, type ComponentRef, type ReactNode } from "react";
import { Avatar } from "./avatar";
import { focusRing } from "./focus-ring";
import { useHoverTransition } from "./hover";
import { Skeleton } from "./skeleton";
import { Text } from "./text";
import { spacing, typography } from "./tokens";

/**
 * The card around a person: `DESIGN.md` → PersonRow, reduced to the fields a
 * person list carries. The row is a link to the profile; the lists never carry
 * wishes, email, id or the hidden flag (NFR-3, AD-13).
 */
const cardSkin = {
  backgroundColor: "$surface",
  borderWidth: 1,
  borderColor: "$border",
  borderRadius: "$lg",
  padding: "$card-padding",
  minHeight: "$row-height",
  justifyContent: "center",
} as const;

/**
 * v8 mobile list variant: the cheers of a card give way to a plain row that the list
 * separates with a divider — no surface, no frame, 56 px tall around the 40 px avatar.
 */
const rowSkin = {
  backgroundColor: "transparent",
  borderWidth: 0,
  borderRadius: 0,
  paddingVertical: "$2",
  paddingHorizontal: "$1",
  minHeight: "$row-height",
  justifyContent: "center",
} as const;

const variants = {
  variant: {
    card: cardSkin,
    row: rowSkin,
  },
} as const;

const defaultVariants = { variant: "card" } as const;

/** Plain list content: the row without any link behaviour. */
const PlainRow = styled(View, {
  name: "GLPersonRow",
  ...cardSkin,
  variants,
  defaultVariants,
});

/**
 * The row that is also a real link. `render="a"` makes the web root an
 * `<a href>` — the browser then handles «открыть в новой вкладке», the middle
 * click and the context menu itself, without the router. The anchor resets the
 * browser underline (text decoration is inherited by the text descendants) and
 * keeps the pointer, the press feedback and the focus ring of the other
 * interactive surfaces (`DESIGN.md` → App). On hover the card fills `$muted`
 * (CLE-129); a row on the page background takes the same fill.
 */
const LinkRow = styled(View, {
  name: "GLPersonRowLink",
  ...cardSkin,
  display: "flex",
  textDecorationLine: "none",
  cursor: "pointer",
  opacity: "press:0.9",
  ...focusRing,
  variants: {
    variant: {
      card: { backgroundColor: "$surface hover:$muted" },
      row: { backgroundColor: "transparent hover:$muted" },
    },
  },
  defaultVariants,
});

export type PersonRowVariant = "card" | "row";

/**
 * The name and the nick never squeeze into a couple of letters: whatever the row
 * carries on the right, the text column keeps this much room and the name ends in
 * an ellipsis instead (`DESIGN.md` → PersonRow).
 */
const NAME_MIN_WIDTH = 96;

/**
 * The state action of a narrow row starts under the text, not under the avatar:
 * the 40 px avatar plus the 8 px gap of the row's `$2`.
 */
const ACTION_INDENT = spacing["avatar-md"] + 8;

export type PersonRowProps = {
  displayName: string;
  nick: string;
  /**
   * The person's photo; without it the avatar shows the initials of the name. The
   * avatar is decorative — the name is written next to it.
   */
  photoUrl?: string | null;
  /**
   * `card` (default) is the surface card of the older lists; `row` is the v8 mobile
   * list variant — a plain row the list divides with a hairline.
   */
  variant?: PersonRowVariant;
  /**
   * The relation or subscription chip on the right of the row (`RelationshipChip`
   * in the app). It is part of the row's accessible name, which the caller builds.
   */
  chip?: ReactNode;
  /**
   * The visible state action of the row — one slot, e.g. the answer pair
   * «Принять» / «Отклонить» of an incoming request (`DESIGN.md` → PersonRow). It is
   * a sibling of the profile link, never its child, so a press on the action cannot
   * open the profile. All the other actions belong to the ⋮ menu.
   *
   * Below the `medium` breakpoint (600 px) the slot moves to its own line under the
   * link, indented to the text: the answer pair and the ⋮ would otherwise squeeze
   * the name into a couple of letters. The ⋮ stays on the first line, on the right.
   */
  action?: ReactNode;
  /**
   * The row's own controls, e.g. the ⋮ menu. They are siblings of the profile
   * link, never its children, so a press on a control cannot open the profile.
   */
  actions?: ReactNode;
  /**
   * The accessible name of the profile link, e.g. «Открыть профиль @nick».
   * The visible text is the name and `@ник` only.
   */
  pressLabel?: string;
  /**
   * The profile address. With it the row is a link and the web draws an
   * `<a href>`; without it the row is plain list content.
   */
  href?: string;
  /**
   * The router's press, handed over by the router's `Link asChild`; a phone
   * needs it because it has no anchor of its own.
   */
  onPress?: (event?: unknown) => void;
  testID?: string;
};

/**
 * `forwardRef` is part of the link contract: `Link asChild` puts `href`,
 * `onPress` and the `ref` onto the row's root. Nothing else is taken from that
 * element, so the router's extra web `onClick` cannot run the navigation twice.
 */
export const PersonRow = forwardRef<ComponentRef<typeof LinkRow>, PersonRowProps>(
  function PersonRow(
    { displayName, nick, photoUrl, variant = "card", chip, action, actions, pressLabel, href, onPress, testID },
    ref,
  ) {
    const transition = useHoverTransition();
    // `DESIGN.md` → PersonRow: on a phone the state action takes its own line under
    // the link, so the name keeps its width; from `medium` (600 px) the action, the
    // chip and the ⋮ share the row with the link.
    const medium = useMedia().medium;
    // A row with a state action or a menu gives the link the rest of the width and
    // keeps both controls on the right; without them the row itself is full width.
    const hasAside = action !== undefined || actions !== undefined;
    const stackedAction = action !== undefined && !medium;
    const content = (
      <XStack alignItems="center" gap="$2" flex={1}>
        <Avatar name={displayName} photoUrl={photoUrl} size="md" decorative testID={testID ? `${testID}-avatar` : undefined} />
        <YStack gap="$1" flex={1} minWidth={NAME_MIN_WIDTH}>
          <Text kind="body-strong" numberOfLines={1}>
            {displayName}
          </Text>
          <Text kind="body-sm" tone="muted" numberOfLines={1}>
            @{nick}
          </Text>
        </YStack>
        {chip ? <View flexShrink={0}>{chip}</View> : null}
      </XStack>
    );

    function renderCard() {
      if (href === undefined) {
        return (
          <PlainRow
            ref={ref}
            testID={testID}
            variant={variant}
            flex={hasAside ? 1 : undefined}
            width={hasAside ? undefined : "100%"}
            minWidth={0}
          >
            {content}
          </PlainRow>
        );
      }

      // Tamagui's `View` props type has no `href`; the anchor attribute is spread
      // past it, and `render="a"` turns the root into the element that takes it.
      const anchor = { href };

      return (
        <LinkRow
          ref={ref}
          render="a"
          {...anchor}
          role="link"
          aria-label={pressLabel}
          onPress={onPress}
          transition={transition}
          testID={testID}
          variant={variant}
          flex={hasAside ? 1 : undefined}
          width={hasAside ? undefined : "100%"}
          minWidth={0}
        >
          {content}
        </LinkRow>
      );
    }

    if (!hasAside) return renderCard();

    const menu = actions === undefined ? null : <View flexShrink={0}>{actions}</View>;

    if (stackedAction) {
      return (
        <YStack width="100%" gap="$2">
          <XStack width="100%" alignItems="center" flexWrap="nowrap" gap="$2">
            {renderCard()}
            {menu}
          </XStack>
          {/*
            The action is still a sibling of the link, never its child; the indent
            lines it up with the name and the nick instead of the avatar.
          */}
          <View alignSelf="flex-start" paddingLeft={ACTION_INDENT}>
            {action}
          </View>
        </YStack>
      );
    }

    return (
      <XStack width="100%" alignItems="center" flexWrap="nowrap" gap="$2">
        {renderCard()}
        {action === undefined ? null : <View flexShrink={0}>{action}</View>}
        {menu}
      </XStack>
    );
  },
);

PersonRow.displayName = "PersonRow";

export type PersonRowSkeletonProps = {
  testID?: string;
};

/** A skeleton shaped like a `PersonRow`: the avatar circle, the name and the `@ник`. */
export function PersonRowSkeleton({ testID }: PersonRowSkeletonProps) {
  return (
    <XStack testID={testID} width="100%" alignItems="center" gap="$2" paddingVertical="$2" minHeight="$row-height">
      <Skeleton width={40} height={40} borderRadius="$full" />
      <YStack flex={1} gap="$1">
        <Skeleton height={typography["body-strong"].lineHeight} width="60%" />
        <Skeleton height={typography["body-sm"].lineHeight} width="30%" />
      </YStack>
    </XStack>
  );
}

PersonRowSkeleton.displayName = "PersonRowSkeleton";
