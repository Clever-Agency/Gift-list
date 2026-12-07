import {
  Avatar,
  Heading,
  OverflowMenu,
  Text,
  XStack,
  YStack,
  type OverflowMenuItem,
} from "@gift-list/ui";
import { NotificationBell } from "@/ui/notification-bell";

export type ProfileHeaderProps = {
  /** The person's display name: the `h1` of the wishlist screen. */
  displayName: string;
  /** The `@ник` line, already formatted by the screen. */
  nickLabel: string;
  /** The accessible name of the ⋮ trigger, e.g. «Действия: Аня». */
  actionsLabel: string;
  /** The title of the menu layer: the same name, without a sentence. */
  menuTitle: string;
  /** Header actions of the screen: edit and copy the owner's, relation actions for a visitor. */
  items: readonly OverflowMenuItem[];
  testID?: string;
};

/**
 * `DESIGN.md` → «Личные данные» и «Навигация приложения»: the header of `/u/{ник}`
 * — avatar or initials, the name as `h1`, the `@ник` line, the notification bell
 * of a root screen (D-69) and the one ⋮ with every action of the screen (D-71,
 * D-81). The chip «Это вы» and the «Зовёт в друзья» line are not drawn: the first
 * is redundant, the second belongs to the notifications.
 *
 * The component is placeholder-free on purpose: it reads no session and keeps no
 * state. The screen builds the closed set of menu rows and the `@ник` sentence, so
 * the phone and the browser render the same header, and the catalog can show every
 * relation state without a backend (`profile-header.stories.tsx`).
 */
export function ProfileHeader({
  displayName,
  nickLabel,
  actionsLabel,
  menuTitle,
  items,
  testID = "profile-owner",
}: ProfileHeaderProps) {
  return (
    <XStack testID={testID} gap="$3" alignItems="center" width="100%">
      <Avatar name={displayName} size="lg" decorative testID="profile-avatar" />
      <YStack flex={1} minWidth={0} gap="$1">
        <Heading level={1} kind="display-sm">
          {displayName}
        </Heading>
        <Text kind="caption" tone="muted">
          {nickLabel}
        </Text>
      </YStack>
      <NotificationBell />
      {items.length > 0 ? (
        <OverflowMenu
          label={actionsLabel}
          title={menuTitle}
          items={[...items]}
          testID="profile-actions"
        />
      ) : null}
    </XStack>
  );
}

ProfileHeader.displayName = "ProfileHeader";
