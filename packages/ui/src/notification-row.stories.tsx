import type { Meta, StoryObj } from "@storybook/react";
import { YStack } from "@tamagui/stacks";
import type { ComponentType } from "react";
import { propDoc } from "../../../.storybook/argTypes";
import { Button } from "./button";
import { Bell } from "./icons";
import { NotificationRow, type NotificationRowProps } from "./notification-row";

/**
 * The row props plus the «есть действие» handle. The icon and the actions are
 * slots, so the catalog keeps a ready-made bell and one action button behind
 * controls instead of node knobs. The cast on `component` below is what lets the
 * Docs controls and the story args see the handle; the component stays unchanged.
 */
type NotificationRowCatalogProps = NotificationRowProps & { withActions: boolean };

const BELL = <Bell size={20} />;

const FRIEND_INVITE = "Анна Ковалёва хочет добавить вас в друзья";

/** The ready-made action of the «есть действие» handle: a reservation notice. */
const WAITING_ACTION = <Button variant="secondary" label="Подарил" busy />;

/**
 * One row of the notifications list: the read envelope, the person's avatar or the
 * section glyph, the message, the subtitle, the time and the optional actions.
 * The sandbox turns the props and keeps the slots behind handles.
 */
const meta = {
  title: "UI/NotificationRow",
  component: NotificationRow as ComponentType<NotificationRowCatalogProps>,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: `
One row of the notifications list (\`EXPERIENCE.md\` → Notifications): the read envelope, the person's avatar or the section glyph, a three-line message, an optional subtitle, the time and the optional actions. The unread row takes the \`body-strong\` weight, so the state is not colour alone.

What is not a prop:

- The read state is an envelope that never presses: closed \`Mail\` in \`primary\` while unread, open \`MailOpen\` in \`muted-foreground\` once read. It is decorative (\`aria-hidden\`) and has no handler or button look; the word «Новое» in the accessible name carries the state (\`docs/ui-rules.md\` п. 17). There is no colour dot.
- The leading slot is either a person or a glyph. A notice about a person (\`FRIEND_*\`, \`DATE_FRIEND\`, \`DATE_CUSTOM\`) passes \`personName\`: the row then shows the \`Avatar\` with the initials of the name — not of the nick — and a contrast ring. The avatar is decorative (\`aria-hidden\`), because the message already names the person.
- Without \`personName\` the row shows the section \`icon\` the screen passes, and hides it from screen readers (\`aria-hidden\`) because the message already says what happened.
- The actions are a slot too — a row that waits for the person gets a button under the copy. The «есть действие» handle stands a ready-made one in.
- Without \`onPress\` the copy is a plain group with a composed accessible name; with it the copy becomes one button (\`role="button"\`) of at least 44 px.
- \`selected\` only paints the \`muted\` background of the row picked in a two-pane list.
        `.trim(),
      },
    },
  },
  argTypes: {
    message: propDoc({
      description: "The message of the row, at most three lines; the unread row reads it in `body-strong`.",
      type: "string",
      required: true,
      control: "text",
    }),
    time: propDoc({
      description: "When it happened, already formatted by the caller, e.g. «Сегодня, 10:24».",
      type: "string",
      required: true,
      control: "text",
    }),
    subtitle: propDoc({
      description: "A second line under the message, e.g. what happened next.",
      type: "string",
      control: "text",
    }),
    unread: propDoc({
      description:
        "An unread row: the closed `primary` envelope and the `body-strong` message. The envelope is decorative — the weight and the accessible name («Новое») carry the state.",
      type: "boolean",
      required: true,
      defaultValue: "false",
    }),
    newLabel: propDoc({
      description:
        "The word for the unread state, e.g. «Новое»: it goes into the accessible name ahead of the message.",
      type: "string",
      required: true,
      control: "text",
    }),
    personName: propDoc({
      description:
        "Имя человека, о котором уведомление (`personName`): слева появляется аватар с инициалами имени и контрастной обводкой вместо значка раздела. Пусто — виден значок `icon`.",
      type: "string",
      control: "text",
    }),
    icon: propDoc({
      description:
        "The section glyph, drawn by the app and decorative (`aria-hidden`). Ignored while `personName` is set. The catalog shows a ready-made bell.",
      type: "ReactNode",
      control: false,
    }),
    actions: propDoc({
      description:
        "The actions under the copy, wrapping at a narrow width. A slot; the «есть действие» handle stands one ready-made button in.",
      type: "ReactNode",
      control: false,
    }),
    selected: propDoc({
      description: "The row picked in a two-pane list: the `muted` background, and nothing else changes.",
      type: "boolean",
      defaultValue: "false",
    }),
    onPress: propDoc({
      description:
        "Opens the notification. Not a control: with it the copy becomes one button, without it the copy is a plain group.",
      type: "() => void",
      control: false,
    }),
    withActions: {
      name: "есть действие",
      description:
        "Ручка каталога: показать в слоте `actions` готовую кнопку действия брони «Подарил».",
      control: "boolean",
      table: {
        category: "Ручки каталога",
        type: { summary: "boolean" },
        defaultValue: { summary: "false" },
      },
    },
  },
  args: {
    message: "Срок брони «Абонемент в ботанический сад» истёк. Если ничего не сделать, бронь снимется 3 декабря",
    time: "Сегодня, 10:24",
    newLabel: "Новое",
    unread: true,
    icon: BELL,
    selected: false,
    withActions: false,
  },
  globals: { viewport: { value: "w360" } },
} satisfies Meta<NotificationRowCatalogProps>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The row with the «есть действие» handle applied. */
function NotificationRowPreview({
  withActions,
  actions,
  icon,
  ...rowArgs
}: NotificationRowCatalogProps) {
  return (
    <YStack width={360} maxWidth="100%" backgroundColor="$surface">
      <NotificationRow
        {...rowArgs}
        icon={icon ?? BELL}
        actions={withActions ? (actions ?? WAITING_ACTION) : undefined}
      />
    </YStack>
  );
}

NotificationRowPreview.displayName = "NotificationRowPreview";

/** The sandbox: write the message, the subtitle and the time, flip `unread` and
 * «есть действие». `unread` picks the closed `primary` envelope, an empty
 * `personName` keeps the ready-made bell and a name turns the leading slot into
 * the avatar of that person. */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    return <NotificationRowPreview {...args} />;
  },
};

/**
 * A notice about a person: the avatar with the initials of the name, not an icon
 * of the «люди» kind. The same row serves a friend request, a birthday reminder
 * and a personal date.
 */
export const FriendRequest: Story = {
  args: {
    message: FRIEND_INVITE,
    personName: "Анна Ковалёва",
    time: "Сегодня, 09:15",
  },
  render: function FriendRequestBody(args) {
    return <NotificationRowPreview {...args} />;
  },
};

/** A row that waits for the person: the action button sits under the copy. */
export const WaitingForAction: Story = {
  args: { withActions: true },
  render: function WaitingForActionStory(args) {
    return <NotificationRowPreview {...args} />;
  },
};

/** An unread row with a long Cyrillic message: three lines, then the ellipsis. */
export const UnreadLongCyrillic: Story = {
  tags: ["!dev"],
  render: function UnreadLongCyrillicStory(args) {
    return <NotificationRowPreview {...args} />;
  },
};

/** A read row: the open `MailOpen` envelope, a subtitle and a later time. */
export const ReadStale: Story = {
  tags: ["!dev"],
  args: { unread: false, subtitle: "Даритель уже ответил", time: "Вчера, 18:02" },
  render: function ReadStaleStory(args) {
    return <NotificationRowPreview {...args} />;
  },
};

/** The picked row of a two-pane list: the `muted` background. */
export const Selected: Story = {
  tags: ["!dev"],
  args: { selected: true },
  render: function SelectedStory(args) {
    return <NotificationRowPreview {...args} />;
  },
};

/** A long two-word Cyrillic name: the initials take the first letter of each word. */
export const LongCyrillicName: Story = {
  tags: ["!dev"],
  args: {
    message: "Александра Константинопольская приняла запрос в друзья",
    personName: "Александра Константинопольская",
    unread: false,
    subtitle: "Теперь вы друзья",
    time: "Вчера, 21:40",
  },
  render: function LongCyrillicNameStory(args) {
    return <NotificationRowPreview {...args} />;
  },
};

/** A name without letters — an emoji: the user glyph instead of an empty plate. */
export const NameWithoutLetters: Story = {
  tags: ["!dev"],
  args: {
    message: "😀 хочет добавить вас в друзья",
    personName: "😀",
    time: "Позавчера, 12:05",
  },
  render: function NameWithoutLettersStory(args) {
    return <NotificationRowPreview {...args} />;
  },
};

/** A one-word name: the initials are its single letter, not an empty plate. */
export const SingleWordName: Story = {
  tags: ["!dev"],
  args: {
    message: "Аня приняла запрос в друзья",
    personName: "Аня",
    time: "Сегодня, 08:40",
  },
  render: function SingleWordNameStory(args) {
    return <NotificationRowPreview {...args} />;
  },
};

/**
 * A birthday reminder about a Friend: the avatar of the person, the day in the
 * message and the count of open wishes in the subtitle (Story 7.3).
 */
export const BirthdayReminder: Story = {
  tags: ["!dev"],
  args: {
    message: "У Ани день рождения 14 марта",
    personName: "Аня",
    subtitle: "Открытых желаний: 4",
    time: "Вчера, 10:00",
  },
  render: function BirthdayReminderStory(args) {
    return <NotificationRowPreview {...args} />;
  },
};

