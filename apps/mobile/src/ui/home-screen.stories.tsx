import type { Meta, StoryObj } from "@storybook/react";
import type { EditorialCollectionSummary } from "@gift-list/contracts";
import { HomeScreen, type HomeState } from "./home-screen";
import type { HomeIdea } from "./home-feed";

/**
 * Экран «Главная» (D-70, CLE-152): приветствие с колокольчиком, «Подборки» с
 * переходом «Все подборки» и «Идеи для вас» — первые идеи самых новых
 * опубликованных подборок. Экран рисует переданное состояние: запрос, сессию и
 * тост держит маршрут, поэтому каталог показывает его без сети.
 *
 * Слота партнёров и пустых блоков нет: если подборок или идей нет, остаётся
 * только приветствие (D-70, решение 6).
 */
const meta = {
  title: "App/HomeScreen",
  component: HomeScreen,
  tags: ["autodocs"],
  // Кадр каталога — сам экран: `Screen`/`SafeArea`/`PageScroll` занимают вьюпорт.
  parameters: { layout: "fullscreen", screenFrame: true },
  globals: { viewport: { value: "w360" } },
} satisfies Meta<typeof HomeScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

function noop() {}

const collections: EditorialCollectionSummary[] = [
  {
    id: "c1",
    title: "На Новый год",
    description: null,
    coverImageUrl: null,
    itemCount: 24,
  },
  {
    id: "c2",
    title: "Для рыбалки",
    description: null,
    coverImageUrl: null,
    itemCount: 12,
  },
  {
    id: "c3",
    title: "Подарки для тех, кто всё уже купил и не знает, чего хочет",
    description: null,
    coverImageUrl: null,
    itemCount: 3,
  },
];

const ideas: HomeIdea[] = [
  {
    id: "i1",
    collectionId: "c1",
    title: "Термос, который держит тепло сутки",
    description: "Сталь, 750 мл, с широким горлом",
    imageUrl: null,
  },
  {
    id: "i2",
    collectionId: "c1",
    title: "Плед из мериносовой шерсти",
    description: "Тёплый, но лёгкий — помещается в рюкзак",
    imageUrl: null,
  },
  {
    id: "i3",
    collectionId: "c2",
    title: "Набор блёсен для зимней рыбалки",
    description: null,
    imageUrl: null,
  },
  {
    id: "i4",
    collectionId: "c2",
    title: "Складной стул с чехлом",
    description: "Выдерживает 130 кг, чехол в комплекте",
    imageUrl: null,
  },
];

const base = {
  userName: "Мария Петрова",
  onRetry: noop,
};

/** Витрина: подборки и идеи, две колонки на 360 px. */
export const Default: Story = {
  args: {
    ...base,
    state: { status: "ready", collections, ideas } satisfies HomeState,
  },
};

/** Длинное имя: приветствие берёт первое слово и переносится, если места мало. */
export const LongName: Story = {
  args: {
    ...base,
    userName: "Александра-Екатерина Константинопольская",
    state: { status: "ready", collections, ideas } satisfies HomeState,
  },
};

/** Подборок и идей ещё нет: остаётся приветствие, пустых блоков не рисуем. */
export const GreetingOnly: Story = {
  args: {
    ...base,
    state: { status: "ready", collections: [], ideas: [] } satisfies HomeState,
  },
};

/** Обрыв сети: «Не получилось загрузить» и «Повторить». */
export const NetworkError: Story = {
  tags: ["!dev"],
  args: { ...base, state: { status: "error", kind: "network" } },
};

/** Загрузка: скелет карточек той же формы, что и витрина. */
export const Loading: Story = {
  tags: ["!dev"],
  args: { ...base, state: { status: "loading" } },
};
