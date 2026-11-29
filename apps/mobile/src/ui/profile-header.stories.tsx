import type { Meta, StoryObj } from "@storybook/react";
import { XStack, type OverflowMenuItem } from "@gift-list/ui";
import { ProfileHeader } from "./profile-header";

/**
 * Шапка вишлиста `/u/{ник}` (П4.2, D-69, D-71, D-81): аватар или инициалы, имя в
 * `h1`, строка `@ник`, колокольчик уведомлений корневого экрана и одна кнопка `⋮`
 * со всеми действиями экрана. Чипа «Это вы» и повтора «Зовёт в друзья» нет —
 * второе живёт в уведомлениях.
 *
 * Состояния меню по отношению — данные, а не ветки компонента: экран собирает
 * закрытый набор пунктов, каталог передаёт такие же списки. Длинное имя
 * переносится, а не обрезается; `⋮` остаётся справа одной строкой.
 */
const meta = {
  title: "App/ProfileHeader",
  component: ProfileHeader,
  tags: ["autodocs"],
  globals: { viewport: { value: "w360" } },
  decorators: [
    function Frame(Story) {
      return (
        <XStack width={328} padding={16}>
          <Story />
        </XStack>
      );
    },
  ],
} satisfies Meta<typeof ProfileHeader>;

export default meta;

type Story = StoryObj<typeof meta>;

function noop() {}

const ownerItems: OverflowMenuItem[] = [
  { key: "edit", label: "Редактировать", onPress: noop },
  { key: "copy-link", label: "Скопировать ссылку", onPress: noop },
  { key: "copy-invite", label: "Скопировать ссылку-приглашение", onPress: noop },
];

const strangerItems: OverflowMenuItem[] = [
  { key: "add-friend", label: "Добавить в друзья", onPress: noop },
  { key: "subscribe", label: "Подписаться", onPress: noop },
  { key: "block", label: "Заблокировать", onPress: noop, destructive: true },
];

/** Свой вишлист: «Редактировать», ссылка на вишлист и ссылка-приглашение. */
export const Playground: Story = {
  args: {
    displayName: "Аня",
    nickLabel: "@anya",
    actionsLabel: "Действия: Аня",
    menuTitle: "Аня",
    items: ownerItems,
  },
};

/** Чужой профиль: действия по отношению, «Заблокировать» — последним и красным. */
export const Stranger: Story = {
  args: {
    displayName: "Олег",
    nickLabel: "@oleg",
    actionsLabel: "Действия: Олег",
    menuTitle: "Олег",
    items: strangerItems,
  },
};

/** Длинная кириллица на 360 px: имя переносится, ник и `⋮` остаются на месте. */
export const LongCyrillic: Story = {
  tags: ["!dev"],
  args: {
    displayName: "Анастасия-Александра Константинопольская",
    nickLabel: "@anastasia-konstantinopolskaya",
    actionsLabel: "Действия: Анастасия-Александра Константинопольская",
    menuTitle: "Анастасия-Александра Константинопольская",
    items: ownerItems,
  },
};

/** Пустой набор действий: `⋮` не рисуется, колокольчик и шапка остаются одной строкой. */
export const WithoutActions: Story = {
  tags: ["!dev"],
  args: {
    displayName: "Маша",
    nickLabel: "@masha",
    actionsLabel: "Действия: Маша",
    menuTitle: "Маша",
    items: [],
  },
};
