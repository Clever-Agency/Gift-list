import type { Meta, StoryObj } from "@storybook/react";
import { XStack } from "@gift-list/ui";
import { CommunityNav } from "./community-nav";

/**
 * Строка ссылок-разделов «Сообщества» (`DESIGN.md` → NavTabs, `EXPERIENCE.md` →
 * «Сообщество», D-68): «Друзья (N) · Я подписан (N) · Мои подписчики (N) ·
 * Запросы (N) · Поиск». Активная — заливкой и весом 600, без нижней полосы и
 * подчёркивания; счётчик стоит справа от подписи в той же строке. Это переходы
 * по адресам (на вебе настоящие `<a href>` с `aria-current="page"`), а не
 * `tablist`. Экран передаёт страницу и известные счётчики; неизвестный счётчик
 * не рисуется, «Поиск» числа не имеет.
 */
const meta = {
  title: "App/CommunityNav",
  component: CommunityNav,
  tags: ["autodocs"],
  globals: { viewport: { value: "w360" } },
  args: {
    active: "friends",
    counts: { friends: 4, following: 2, followers: 1, requests: 3 },
  },
  render: function CommunityNavStory(args) {
    return (
      <XStack width={328} padding={16}>
        <CommunityNav {...args} />
      </XStack>
    );
  },
} satisfies Meta<typeof CommunityNav>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Песочница: активная страница и четыре счётчика. */
export const Playground: Story = {};

/** Активен «Я подписан»: заливка и вес переезжают на второй пункт. */
export const ActiveFollowing: Story = {
  tags: ["!dev"],
  args: { active: "following" },
};

/**
 * Счётчики ещё не прочитаны: на экране только подписи, без `(0)` и `(N)`.
 * Так строка выглядит до первого ответа сервера.
 */
export const WithoutCounts: Story = {
  tags: ["!dev"],
  args: { counts: undefined },
};

/** Активен «Поиск» — у него счётчика нет никогда. */
export const ActiveSearch: Story = {
  tags: ["!dev"],
  args: { active: "search" },
};

/**
 * Кольцо фокуса: `play` ставит фокус на первую ссылку по-настоящему, дальше
 * можно пройти Tab по всем пяти — ряд переносится целиком, пункт не режется.
 */
export const FocusRing: Story = {
  tags: ["!dev"],
  args: {},
  play: function focusFriends({ canvasElement }) {
    canvasElement.querySelector<HTMLElement>('[data-testid="community-nav-friends"]')?.focus();
  },
};
