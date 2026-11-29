import type { Meta, StoryObj } from "@storybook/react";
import { XStack } from "@gift-list/ui";
import { ProfileMenu } from "./profile-menu";

/**
 * «Профиль» (Story 6.2, CLE-129; Story 10.1): строки «Мой профиль» с подписью
 * «Как меня видят другие», «Подборки», «Настройки», «Написать в техподдержку»
 * и «Выйти». Меню презентационное: переходы и выход передаёт экран, каталог
 * подставляет пустые обработчики.
 *
 * Карточка скруглённая и обрезает содержимое, а каждая строка — `Pressable` с
 * кольцом фокуса: у карточки внутренний отступ 4 px (2 px кольца + 2 px
 * отступа), у последней строки нет разделителя (`docs/ui-rules.md` §1, D-84).
 */
const meta = {
  title: "App/ProfileMenu",
  component: ProfileMenu,
  tags: ["autodocs"],
  globals: { viewport: { value: "w360" } },
} satisfies Meta<typeof ProfileMenu>;

export default meta;

type Story = StoryObj<typeof meta>;

function noop() {}

/** Телефон 360 px: все пять строк, высота строки 56, зона касания больше 44. */
export const Compact: Story = {
  args: {
    onOpenProfile: noop,
    onOpenCollections: noop,
    onOpenSettings: noop,
    onSignOut: noop,
  },
  render: function CompactStory(args) {
    return (
      <XStack width={328} padding={16}>
        <ProfileMenu {...args} />
      </XStack>
    );
  },
};

/** Широкая колонка: меню читается как список и не растягивается на весь экран. */
export const Wide: Story = {
  tags: ["!dev"],
  args: {
    onOpenProfile: noop,
    onOpenCollections: noop,
    onOpenSettings: noop,
    onSignOut: noop,
  },
  globals: { viewport: { value: "w1280" } },
  render: function WideStory(args) {
    return (
      <XStack width={720} padding={16}>
        <ProfileMenu {...args} />
      </XStack>
    );
  },
};

/** Выход в полёте: строка «Выйти» показана недоступной, второй раз не нажать. */
export const SigningOut: Story = {
  args: {
    onOpenProfile: noop,
    onOpenCollections: noop,
    onOpenSettings: noop,
    onSignOut: noop,
    signingOut: true,
  },
  render: function SigningOutStory(args) {
    return (
      <XStack width={328} padding={16}>
        <ProfileMenu {...args} />
      </XStack>
    );
  },
};

/**
 * Узкая колонка 240 px: подписи каталога самые короткие («Мой профиль»,
 * «Настройки»), и на этой ширине видно, что строка переносится, а не обрезается;
 * высота строки — `min-height`, зона касания остаётся больше 44.
 */
export const Narrow: Story = {
  tags: ["!dev"],
  args: {
    onOpenProfile: noop,
    onOpenCollections: noop,
    onOpenSettings: noop,
    onSignOut: noop,
  },
  render: function NarrowStory(args) {
    return (
      <XStack width={240} padding={16}>
        <ProfileMenu {...args} />
      </XStack>
    );
  },
};

/**
 * Кольцо фокуса на строке «Подборки»: `play` ставит фокус по-настоящему, и
 * браузер рисует `:focus-visible`. Карточка не срезает кольцо — у неё отступ
 * 4 px, а у последней строки нет разделителя (`docs/ui-rules.md` §1, D-84).
 * Дальше можно пройти Tab по всем строкам.
 */
export const FocusRing: Story = {
  tags: ["!dev"],
  args: {
    onOpenProfile: noop,
    onOpenCollections: noop,
    onOpenSettings: noop,
    onSignOut: noop,
  },
  render: function FocusRingStory(args) {
    return (
      <XStack width={328} padding={16}>
        <ProfileMenu {...args} />
      </XStack>
    );
  },
  play: function focusCollectionRow({ canvasElement }) {
    canvasElement
      .querySelector<HTMLElement>('[data-testid="profile-menu-collections"]')
      ?.focus();
  },
};
