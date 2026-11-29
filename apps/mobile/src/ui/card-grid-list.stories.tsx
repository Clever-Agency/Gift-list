import type { GiftCard } from "@gift-list/contracts";
import type { Meta, StoryObj } from "@storybook/react";
import { YStack } from "@gift-list/ui";
import type { ReactNode } from "react";
import { propDoc } from "../../../../.storybook/argTypes";
import { CardGridList } from "./card-grid-list";
import { WishCard } from "./gift-card";

/**
 * Сетка карточек (D-84 п. 18, `DESIGN.md` → Layout → columns): одна сетка всех
 * списков желаний. На вебе это настоящий CSS grid — две колонки до `bp-expanded`,
 * три от него, каждая карточка на всю ширину ячейки; пиксельной ширины из JS нет,
 * поэтому ресайз не заставляет последнюю карточку ряда «прыгать». Сетка — `list`,
 * карточка — `listitem`.
 */
const meta = {
  title: "App/CardGridList",
  component: CardGridList,
  tags: ["autodocs"],
  globals: { viewport: { value: "w360" } },
  parameters: {
    docs: {
      description: {
        component: `
The one card grid of the app (D-84 п. 18). On the web it is a real CSS grid:
\`grid-template-columns: repeat(2, minmax(0, 1fr))\` and a third track from the \`expanded\` breakpoint, \`gap: grid-gap\`. Every card fills its cell (\`width="100%"\`), so no pixel width is computed in JS and a smooth resize cannot move the last card of a row.

The phone keeps the wrapping row of the previous layout: there the cards take the pixel width \`useCardGrid\` counts from the window.

\`role="list"\` + a \`listitem\` per card keeps the reading order row by row; masonry and CSS \`order\` are not allowed. \`label\` gives the list its accessible name («Идеи подборки»).
        `.trim(),
      },
    },
  },
  argTypes: {
    label: propDoc({
      description:
        "The accessible name of the list, e.g. «Идеи подборки». Without it a screen reader meets only the items.",
      type: "string",
      control: "text",
    }),
    alignStart: propDoc({
      description:
        "Rows start at their own top edge instead of stretching every cell: a grid of cards of different heights. Off by default (cells stretch).",
      type: "boolean",
      control: "boolean",
    }),
  },
  args: { alignStart: true, label: "Идеи подборки" },
} satisfies Meta<typeof CardGridList>;

export default meta;

type Story = StoryObj<typeof meta>;

function sample(overrides: Partial<GiftCard> = {}): GiftCard {
  return {
    id: "gift-1",
    title: "Плед из шерсти мериноса",
    description: null,
    priceAmount: 250000,
    priceCurrency: "RUB",
    linkUrl: null,
    visibility: "PUBLIC",
    quantity: "SINGLE",
    expiresOn: null,
    archivedAt: null,
    tags: [{ catalogId: "home", label: "дом" }],
    status: "OPEN",
    reservedBy: null,
    reservationLabel: null,
    ownerAction: null,
    ...overrides,
  };
}

/** Seven wishes, as the wishlist draws them: two columns at 360 px. */
const seven: GiftCard[] = [
  sample({ id: "g1" }),
  sample({ id: "g2", title: "Свитер", priceAmount: 1050, priceCurrency: "BYN" }),
  sample({ id: "g3", title: "Книга" }),
  sample({ id: "g4", title: "Плед", quantity: "UNLIMITED" }),
  sample({ id: "g5", title: "Наушники с шумоподавлением", tags: [] }),
  sample({ id: "g6", title: "Кофемолка" }),
  sample({ id: "g7", title: "Набор для рисования" }),
];

function cards(): ReactNode {
  return seven.map(function renderCard(card) {
    return <WishCard key={card.id} gift={card} width="100%" />;
  });
}

/** Песочница: семь карточек на 360 px — две колонки, каждая на всю ячейку. */
export const Playground: Story = {
  args: { children: cards() },
  render: function PlaygroundStory(args) {
    return (
      <YStack padding="$page-gutter">
        <CardGridList {...args}>{cards()}</CardGridList>
      </YStack>
    );
  },
};

/** Широкое окно: та же сетка уже в три колонки, без смены разметки. */
export const ThreeColumns: Story = {
  globals: { viewport: { value: "w1280" } },
  args: { children: cards() },
  render: function ThreeColumnsStory(args) {
    return (
      <YStack padding="$page-gutter medium:$page-gutter-lg">
        <CardGridList {...args}>{cards()}</CardGridList>
      </YStack>
    );
  },
};

/** Карточки разной высоты: `alignStart` держит каждую по её содержимому. */
export const UnevenHeights: Story = {
  tags: ["!dev"],
  args: { alignStart: true, children: cards() },
  render: function UnevenHeightsStory(args) {
    return (
      <YStack padding="$page-gutter">
        <CardGridList {...args}>
          <WishCard gift={sample({ id: "u1" })} width="100%" />
          <WishCard
            gift={sample({ id: "u2", title: "Свитер", priceAmount: null, priceCurrency: null })}
            width="100%"
          />
          <WishCard gift={sample({ id: "u3", title: "Книга" })} width="100%" />
        </CardGridList>
      </YStack>
    );
  },
};
