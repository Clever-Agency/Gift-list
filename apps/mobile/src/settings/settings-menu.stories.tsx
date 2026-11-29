import type { Meta, StoryObj } from "@storybook/react";
import { XStack } from "@gift-list/ui";
import { SettingsMenu, type SettingsMenuItem } from "./settings-menu";

/**
 * Хаб настроек (CLE-152/П4.5, D-72): карточка из пяти строк-пунктов —
 * «Личные данные», «Мои даты», «Параметры приложения», «Написать в
 * техподдержку» и destructive «Выйти». Компонент презентационный: адреса и
 * обработчики передаёт экран, каталог подставляет пустые.
 *
 * Строка с `href` — настоящая ссылка на вебе и получает общий сброс ссылки:
 * без подчёркивания и браузерного цвета (`docs/ui-rules.md` §12). Карточка
 * скруглённая и обрезает содержимое, поэтому у неё внутренний отступ 4 px —
 * кольцо фокуса строки не срезается (§1), а у последней строки нет разделителя.
 */
const meta = {
  title: "App/SettingsMenu",
  component: SettingsMenu,
  tags: ["autodocs"],
  globals: { viewport: { value: "w360" } },
} satisfies Meta<typeof SettingsMenu>;

export default meta;

type Story = StoryObj<typeof meta>;

function noop() {}

const items: SettingsMenuItem[] = [
  { key: "personal", label: "Личные данные", href: "/settings/personal", onPress: noop },
  { key: "dates", label: "Мои даты", href: "/settings/dates", onPress: noop },
  { key: "app", label: "Параметры приложения", href: "/settings/app", onPress: noop },
  { key: "support", label: "Написать в техподдержку", external: true, onPress: noop },
  { key: "sign-out", label: "Выйти", destructive: true, onPress: noop },
];

/** Пять пунктов на 360 px: шеврон у страниц, у «Выйти» его нет. */
export const Hub: Story = {
  args: { items },
  render: function HubStory(args) {
    return (
      <XStack width={328} padding={16}>
        <SettingsMenu {...args} />
      </XStack>
    );
  },
};

/** «Выйти» в полёте: строка недоступна, но остаётся на месте. */
export const SigningOut: Story = {
  tags: ["!dev"],
  args: {
    items: items.map(function disableSignOut(item) {
      return item.key === "sign-out" ? { ...item, disabled: true } : item;
    }),
  },
  render: function SigningOutStory(args) {
    return (
      <XStack width={328} padding={16}>
        <SettingsMenu {...args} />
      </XStack>
    );
  },
};

/**
 * Длинная кириллица: подпись и подсказка переносятся, высота строки — по
 * содержимому, шеврон остаётся справа одной строкой с подписью.
 */
export const LongCyrillic: Story = {
  tags: ["!dev"],
  args: {
    items: [
      {
        key: "personal",
        label: "Личные данные и то, как меня видят другие",
        hint: "Имя, ник, email, день рождения, пол, страна и «Обо мне»",
        href: "/settings/personal",
        onPress: noop,
      },
      {
        key: "app",
        label: "Параметры приложения и уведомления",
        hint: "Поиск, напоминания, часовой пояс, заблокированные",
        href: "/settings/app",
        onPress: noop,
      },
      { key: "sign-out", label: "Выйти из аккаунта на этом устройстве", destructive: true, onPress: noop },
    ],
  },
  render: function LongCyrillicStory(args) {
    return (
      <XStack width={328} padding={16}>
        <SettingsMenu {...args} />
      </XStack>
    );
  },
};

/**
 * Кольцо фокуса: `play` ставит фокус по-настоящему, и браузер рисует
 * `:focus-visible`. Карточка отступом 4 px кольцо не срезает (§1); дальше можно
 * пройти Tab по всем строкам.
 */
export const FocusRing: Story = {
  tags: ["!dev"],
  args: { items },
  render: function FocusRingStory(args) {
    return (
      <XStack width={328} padding={16}>
        <SettingsMenu {...args} />
      </XStack>
    );
  },
  play: function focusPersonalRow({ canvasElement }) {
    canvasElement
      .querySelector<HTMLElement>('[data-testid="settings-menu-personal"]')
      ?.focus();
  },
};
