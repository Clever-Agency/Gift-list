import type { Meta, StoryObj } from "@storybook/react";
import type { EditorialItemDetail } from "@gift-list/contracts";
import {
  CollectionItemScreen,
  type CollectionItemState,
} from "./collection-item-screen";

/**
 * Локальная картинка 4:5: каталог собирается без сети, поэтому фото — data-URI.
 */
const PHOTO =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7C8CFF"/><stop offset="1" stop-color="#B4A7E0"/></linearGradient></defs><rect width="320" height="400" fill="url(#g)"/><circle cx="160" cy="150" r="64" fill="#FFFEFB" opacity=".78"/><path d="M0 330h320v70H0z" fill="#2B3A7A" opacity=".35"/></svg>',
  );

/**
 * Страница идеи подборки (Story 3.6, D-75): фото или заглушка, название, полное
 * описание, ссылка, сердечко над фото и «Назад к подборке». Кнопки «Добавить в мой
 * вишлист» нет — её заменило сердечко, открывающее заполненную форму желания.
 * Экран рисует переданное состояние: запрос, сессию и переходы держит маршрут.
 */
const meta = {
  title: "App/CollectionItemScreen",
  component: CollectionItemScreen,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen", screenFrame: true },
  globals: { viewport: { value: "w360" } },
} satisfies Meta<typeof CollectionItemScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

function noop() {}

const item: EditorialItemDetail = {
  id: "i1",
  collectionId: "c1",
  title: "Термос",
  description:
    "Держит тепло сутки, крышка становится кружкой, а корпус не скользит в мокрых руках. В комплекте две чашки и чехол.",
  linkUrl: "https://shop.example/termos",
  imageUrl: PHOTO,
  priceAmount: null,
  priceCurrency: null,
  tags: [],
};

const base = {
  state: { status: "ready", item } satisfies CollectionItemState,
  onRetry: noop,
};

/** Идея с фото: сердечко в углу фото, ссылка и «Назад к подборке». */
export const Idea: Story = {
  args: base,
};

/** Идеи без фото: на странице — та же заглушка с месяцем, что и на карточке. */
export const Placeholder: Story = {
  args: { ...base, state: { status: "ready", item: { ...item, imageUrl: null } } },
};

/** Длинная кириллица на 360 px: название и описание переносятся, ничего не режется. */
export const LongText: Story = {
  args: {
    ...base,
    state: {
      status: "ready",
      item: {
        ...item,
        title: "Набор для каллиграфии с пером и баночкой туши для начинающих",
        description:
          "Учебник, прописей на год и три пера разной жёсткости: подойдёт и левше, и правше. Тушь не смывается с бумаги, но легко смывается с рук.",
      },
    },
  },
  globals: { viewport: { value: "w360" } },
};

/** Загрузка: одна строка вместо страницы. */
export const Loading: Story = {
  tags: ["!dev"],
  args: { ...base, state: { status: "loading" } },
};

/** Обрыв сети: «Не получилось загрузить» и «Повторить». */
export const NetworkError: Story = {
  tags: ["!dev"],
  args: { ...base, state: { status: "error", kind: "network" } },
};

/** Черновик подборки или неопубликованная идея: общая страница «не найдено». */
export const NotFound: Story = {
  tags: ["!dev"],
  args: { ...base, state: { status: "missing" } },
};
