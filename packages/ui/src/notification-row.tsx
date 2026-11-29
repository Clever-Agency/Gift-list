import type { ReactNode } from "react";
import { View } from "@tamagui/core";
import { XStack, YStack } from "@tamagui/stacks";
import { Avatar } from "./avatar";
import { Mail, MailOpen } from "./icons";
import { Pressable } from "./pressable";
import { Text } from "./text";
import { spacing } from "./tokens";
import { useThemeColor } from "./theme-color";

export type NotificationRowProps = {
  message: string;
  time: string;
  subtitle?: string;
  unread: boolean;
  /** The word for an unread row, e.g. «Новое». It goes into the accessible name ahead of the message. */
  newLabel: string;
  /**
   * The person the notice is about — `personName` of the payload (`FRIEND_*`,
   * `DATE_FRIEND`, `DATE_CUSTOM`). With it the row shows the avatar with the
   * initials of the name instead of the section glyph (`docs/ui-rules.md` п. 16).
   * The avatar is decorative: the message already names the person.
   */
  personName?: string;
  /**
   * The section glyph, drawn by the app and decorative. Ignored while
   * `personName` is set: the notice about a person shows the person.
   */
  icon?: ReactNode;
  actions?: ReactNode;
  selected?: boolean;
  onPress?: () => void;
  testID?: string;
};

export function NotificationRow({
  message, time, subtitle, unread, newLabel, personName, icon, actions, selected, onPress, testID,
}: NotificationRowProps) {
  const person = personName !== undefined;
  const leading = person
    ? <Avatar name={personName} size="md" decorative testID={testID ? `${testID}-avatar` : undefined} />
    : icon;
  // CLE-155 (D-79, п. 21): read or unread is an envelope that never presses —
  // closed `Mail` in `primary` while unread, open `MailOpen` in `muted-foreground`
  // once read. The word «Новое» in the accessible name carries the state, so the
  // glyph itself stays decorative. There is no colour dot any more.
  const Envelope = unread ? Mail : MailOpen;
  const envelopeInk = useThemeColor(unread ? "primary" : "muted-foreground");
  const copy = (
    <>
      <Text kind={unread ? "body-strong" : "body"} numberOfLines={3}>{message}</Text>
      {subtitle ? <Text kind="caption" tone="muted">{subtitle}</Text> : null}
      <Text kind="caption" tone="muted">{time}</Text>
    </>
  );
  const label = [unread ? newLabel : null, message, subtitle, time].filter(Boolean).join(". ");
  return (
    <XStack role="listitem" testID={testID} alignItems="flex-start" gap="$3" paddingVertical="$2"
      borderBottomWidth={1} borderColor="$border" backgroundColor={selected ? "$muted" : "transparent"}
    >
      <View
        testID={testID ? `${testID}-envelope-${unread ? "unread" : "read"}` : undefined}
        aria-hidden
        flexShrink={0}
        marginTop="$1"
      >
        <Envelope size={spacing["icon-small"]} color={envelopeInk} />
      </View>
      {leading ? <View aria-hidden marginTop={person ? "$1" : "$2"}>{leading}</View> : null}
      <YStack flex={1} minWidth={0} gap="$2">
        {onPress ? (
          <Pressable role="button" aria-label={label} onPress={onPress} minHeight="$touch-target" alignItems="flex-start">
            <YStack gap="$1">{copy}</YStack>
          </Pressable>
        ) : (
          <YStack role="group" aria-label={label} gap="$1">{copy}</YStack>
        )}
        {actions ? <XStack flexWrap="wrap" gap="$2">{actions}</XStack> : null}
      </YStack>
    </XStack>
  );
}

NotificationRow.displayName = "NotificationRow";
