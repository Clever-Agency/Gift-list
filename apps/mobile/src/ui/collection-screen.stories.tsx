import type { Meta, StoryObj } from "@storybook/react";
import type { EditorialCollectionDetail } from "@gift-list/contracts";
import { CollectionScreen, type CollectionState } from "./collection-screen";

/** A local picture of the card: the catalog builds offline, so no network image is used. */
const PHOTO =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7C8CFF"/><stop offset="1" stop-color="#B4A7E0"/></linearGradient></defs><rect width="320" height="400" fill="url(#g)"/><circle cx="160" cy="150" r="64" fill="#FFFEFB" opacity=".78"/><path d="M0 330h320v70H0z" fill="#2B3A7A" opacity=".35"/></svg>',
  );

/**
 * Экран одной подборки (Story 10.1 / Story 3.6, D-75): заголовок, описание и сетка
 * карточек идей — фото или заглушка, название и описание по две строки, сердечко
 * поверх фото. Нажатие на карточку открывает страницу идеи, сердечко — форму нового
 * желания; ссылки магазина и полного описания на карточке нет. Экран рисует
 * переданное состояние: запрос и сессию держит маршрут.
 */
const meta = {
  title: "App/CollectionScreen",
  component: CollectionScreen,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen", screenFrame: true },
  globals: { viewport: { value: "w360" } },
} satisfies Meta<typeof CollectionScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

function noop() {}

const collection: EditorialCollectionDetail = {
  id: "c1",
  title: "Для рыбалки",
  description: "Идеи для тех, кто любит воду и долгие вечера у костра.",
  coverImageUrl: null,
  itemCount: 3,
  items: [
    {
      id: "i1",
      title: "Термос",
      description: "Держит тепло сутки, крышка становится кружкой.",
      linkUrl: "https://shop.example/termos",
      imageUrl: PHOTO,
    },
    {
      id: "i2",
      title: "Складной нож",
      description: null,
      linkUrl: null,
      imageUrl: null,
    },
    {
      id: "i3",
      title: "Плед из шерсти мериноса",
      description: "Тёплый, но лёгкий — удобно взять с собой.",
      linkUrl: "https://shop.example/pled",
      imageUrl: PHOTO,
    },
  ],
};

const base = {
  state: { status: "ready", collection } satisfies CollectionState,
  onRetry: noop,
};

/** Сетка идей: фото/заглушка, две строки названия и описания, сердечко на фото. */
export const Grid: Story = {
  args: base,
};

/** Длинная кириллица на 360 px: название и описание обрезаются до двух строк. */
export const LongCopyNarrow: Story = {
  args: {
    ...base,
    state: {
      status: "ready",
      collection: {
        ...collection,
        items: [
          {
            id: "i1",
            title: "Термос с двойными стенками и кнопкой быстрого слива для долгих поездок",
            description:
              "Держит тепло сутки, крышка становится кружкой, а корпус не скользит в мокрых руках — проверено в дождь.",
            linkUrl: "https://shop.example/termos",
            imageUrl: PHOTO,
          },
        ],
      },
    },
  },
  globals: { viewport: { value: "w360" } },
};

/** Загрузка: скелет карточек той же формы, что и сетка. */
export const Loading: Story = {
  tags: ["!dev"],
  args: { ...base, state: { status: "loading" } },
};

/** Обрыв сети: «Не получилось загрузить» и «Повторить». */
export const NetworkError: Story = {
  tags: ["!dev"],
  args: { ...base, state: { status: "error", kind: "network" } },
};

/** Черновик или несуществующая подборка: общая страница «не найдено». */
export const NotFound: Story = {
  tags: ["!dev"],
  args: { ...base, state: { status: "missing" } },
};
