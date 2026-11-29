import type { CircleCard } from "@gift-list/contracts";
import {
  Button,
  OverflowMenu,
  PersonRow,
  PersonRowSkeleton,
  RelationshipChip,
  Text,
  YStack,
  type FocusTarget,
  type OverflowMenuItem,
  type RelationshipChipSize,
} from "@gift-list/ui";
import { Link } from "expo-router";
import type { ReactNode } from "react";
import { useTranslations } from "use-intl";
import { profileRoute } from "@/profile/profile-route";

/**
 * One paged list of the circle: rows, the full count and the cursor of the next
 * page (`GET /me/friends`, `/me/subscriptions`, `/me/subscribers`).
 */
export type CirclePageState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; kind: "network" | "generic" }
  | {
      status: "ready";
      items: CircleCard[];
      total: number;
      nextCursor: string | null;
      loadingMore: boolean;
    };

/**
 * The tail of a paged list: «Загружаем…» while the next page is on the way,
 * «Показаны все (N)» once the cursor is spent, and nothing in between.
 */
export function ListFooter({ state, testID }: { state: CirclePageState; testID: string }) {
  const friends = useTranslations("app.friends");
  if (state.status !== "ready") return null;
  if (state.loadingMore) {
    return (
      <Text kind="caption" tone="muted" textAlign="center" testID={`${testID}-loading-more`}>
        {friends("list.loading")}
      </Text>
    );
  }
  if (state.nextCursor === null) {
    return (
      <Text kind="caption" tone="muted" textAlign="center" testID={`${testID}-all-shown`}>
        {friends("list.allShown", { count: state.total })}
      </Text>
    );
  }
  return null;
}

ListFooter.displayName = "ListFooter";

/**
 * `EXPERIENCE.md` → Cold load: skeletons of the rows, never a lasting spinner.
 * `label` names the busy region: the circle lists say «Загружаем…», the search
 * says «Ищем людей».
 */
export function SkeletonList({ testID, label }: { testID: string; label?: string }) {
  const friends = useTranslations("app.friends");
  return (
    <YStack
      testID={testID}
      role="status"
      aria-busy
      aria-label={label ?? friends("list.loading")}
      gap="$grid-gap"
    >
      {[0, 1, 2].map(function skeletonKey(key) {
        return <PersonRowSkeleton key={key} testID="person-row-skeleton" />;
      })}
    </YStack>
  );
}

SkeletonList.displayName = "SkeletonList";

/** A failed answer of a list: the sentence of the kind and one «Повторить». */
export function RetryView({ text, onPress }: { text: string; onPress: () => void }) {
  const friends = useTranslations("app.friends");
  return (
    <YStack
      width="100%"
      maxWidth="$max-form"
      alignSelf="center"
      paddingVertical="$4"
      gap="$grid-gap"
    >
      <Text tone="muted" textAlign="center">
        {text}
      </Text>
      <Button label={friends("retry")} onPress={onPress} />
    </YStack>
  );
}

RetryView.displayName = "RetryView";

/** The fields every person row draws; a circle card and a search card both fit. */
export type PersonItemCard = { displayName: string; nick: string };

type PersonItemProps = {
  card: PersonItemCard;
  /** The relation or subscription chip, already translated; `undefined` hides it. */
  chip?: string;
  /**
   * `control` makes the chip as tall as a button: the «Ожидает ответа» chip of an
   * outgoing request stands in the row's button slot (`DESIGN.md` → PersonRow).
   */
  chipSize?: RelationshipChipSize;
  /** The visible state action of the row, e.g. the answer pair of a request. */
  action?: ReactNode;
  /** The ⋮ actions of the row; `undefined` renders the row without a menu. */
  menu?: OverflowMenuItem[];
  /** Stores the ⋮ trigger of this row, so an action can put focus back on it. */
  onMenuNode: (nick: string, node: FocusTarget | null) => void;
  /** v8 list: a hairline above this row (every row but the first). */
  divider?: boolean;
  /** The test id namespace: the circle lists keep `friends`, the search uses `search`. */
  testIDPrefix?: string;
};

/**
 * `DESIGN.md` → PersonRow in a circle list: the avatar, the name, `@ник`, one
 * optional chip, one visible state action and the ⋮ menu beside the profile link.
 * The chip is part of the paragraph the reader announces (`EXPERIENCE.md` → подпись
 * строки); the action and ⋮ are siblings of the link, never its children. v8 draws
 * the row as plain list content with dividers.
 */
export function PersonItem({
  card,
  chip,
  chipSize,
  action,
  menu,
  onMenuNode,
  divider = false,
  testIDPrefix = "friends",
}: PersonItemProps) {
  const friends = useTranslations("app.friends");
  const route = profileRoute(card.nick);
  const pressLabel =
    chip === undefined
      ? friends("openProfileLabel", { name: card.displayName, nick: card.nick })
      : friends("openProfileChipLabel", { name: card.displayName, nick: card.nick, chip });

  const row = (
    <PersonRow
      displayName={card.displayName}
      nick={card.nick}
      variant="row"
      pressLabel={pressLabel}
      chip={chip === undefined ? undefined : <RelationshipChip label={chip} size={chipSize} />}
      action={action}
      actions={
        menu === undefined ? undefined : (
          <OverflowMenu
            ref={function setMenuNode(node) {
              onMenuNode(card.nick, node);
            }}
            label={friends("menu.actions", { name: card.displayName })}
            title={card.displayName}
            items={menu}
            testID={`${testIDPrefix}-menu-${card.nick}`}
          />
        )
      }
      testID={`${testIDPrefix}-row-${card.nick}`}
    />
  );

  return (
    <YStack
      role="listitem"
      borderTopWidth={divider ? 1 : 0}
      borderColor="$border"
      paddingVertical="$1"
    >
      {route === null ? (
        row
      ) : (
        <Link href={route.next} asChild>
          {row}
        </Link>
      )}
    </YStack>
  );
}

PersonItem.displayName = "PersonItem";
