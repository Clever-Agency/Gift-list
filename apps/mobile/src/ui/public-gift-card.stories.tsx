import type { Meta, StoryObj } from "@storybook/react";
import type { ReactNode } from "react";
import type { GiftCard as GiftCardData } from "@gift-list/contracts";
import { XStack } from "@gift-list/ui";
import { PublicGiftCard } from "./public-gift-card";

/**
 * The card a link visitor sees (Story 3.3, CLE-84): the same `packages/ui` card,
 * without the visibility chip. The main zone is a link to the wish page
 * `/gifts/{id}` (CLE-129, T4.4). «Куплю сам» does not follow it. The server has
 * already applied `VisibilityPolicy` (AD-7): whatever arrives in `gift` is allowed
 * for this viewer, so the card never inspects `visibility`.
 *
 * The press zone is named by the full `DESIGN.md` → Доступность phrase — title,
 * price, the status the visitor sees and all tags (CLE-135); the holder line is not
 * part of the name. D-77: an open wish has no status word, a reserved one is marked
 * by the lock over the photo and named «Забронировано».
 *
 * `ownerNick` is not a look of the card: it rides along to the wish page, so its
 * «Назад» leads to the owner's list the card belongs to (D-78). A public link list
 * sends `listToken` instead, and the page returns to `/wishlist/{token}`.
 *
 * `heart` (D-75) draws the round heart over the photo; it opens
 * `/gifts/new?from=gift:{id}` and keeps `listToken` when the list has one. The
 * caller hides it on the owner's own wishes.
 */
const meta = {
  title: "App/PublicGiftCard",
  component: PublicGiftCard,
  tags: ["autodocs"],
  args: { gift: publicGift(), width: 328, ownerNick: "anya", heart: true },
} satisfies Meta<typeof PublicGiftCard>;

export default meta;

type Story = StoryObj<typeof meta>;

function publicGift(overrides: Partial<GiftCardData> = {}): GiftCardData {
  return {
    id: "gift-public-1",
    title: "Плед из шерсти мериноса",
    description: "Тёплый, 200 × 140, цвет — овсяный.",
    priceAmount: 250000,
    priceCurrency: "RUB",
    linkUrl: null,
    visibility: "PUBLIC",
    quantity: "SINGLE",
    expiresOn: null,
    archivedAt: null,
    tags: [
      { catalogId: "tag-home", label: "Дом" },
      { catalogId: "tag-cozy", label: "Уют" },
    ],
    status: "OPEN",
    reservedBy: null,
    reservationLabel: null,
    ownerAction: null,
    ...overrides,
  };
}

/** The visitor's list frame: `list` semantics, `listitem` per card. */
function PublicList({ children }: { children: ReactNode }) {
  return (
    <XStack role="list" gap="$3" flexWrap="wrap" width={328}>
      {children}
    </XStack>
  );
}

PublicList.displayName = "PublicList";

/** An open wish: title, description, price and tags — no status word (D-77). */
export const Open: Story = {
  render: function OpenStory(args) {
    return (
      <PublicList>
        <PublicGiftCard {...args} />
      </PublicList>
    );
  },
};

/** The owner's own list, or a card that must not be copied: no heart (D-75). */
export const WithoutHeart: Story = {
  tags: ["!dev"],
  args: { heart: false },
  render: function WithoutHeartStory(args) {
    return (
      <PublicList>
        <PublicGiftCard {...args} />
      </PublicList>
    );
  },
};

/** A reserved wish: the lock over the photo and the holder's shared name. */
export const Reserved: Story = {
  args: {
    gift: publicGift({
      status: "RESERVED",
      reservedBy: { id: "user-2", nick: "masha", displayName: "Маша" },
    }),
  },
  render: function ReservedStory(args) {
    return (
      <PublicList>
        <PublicGiftCard {...args} />
      </PublicList>
    );
  },
};

/** The holder pressed «Подарил»: the visitor reads the stage «Подарено» (Story 5.7). */
export const Given: Story = {
  tags: ["!dev"],
  args: {
    gift: publicGift({
      status: "RESERVED",
      reservationLabel: "GIVEN",
      reservedBy: { id: "user-2", nick: "masha", displayName: "Маша" },
    }),
  },
  render: function GivenStory(args) {
    return (
      <PublicList>
        <PublicGiftCard {...args} />
      </PublicList>
    );
  },
};

/** The holder marked «Купил» and hid the name: the stage «Куплено» stays visible. */
export const BoughtNameHidden: Story = {
  tags: ["!dev"],
  args: {
    gift: publicGift({ status: "RESERVED", reservationLabel: "BOUGHT", reservedBy: null }),
  },
  render: function BoughtNameHiddenStory(args) {
    return (
      <PublicList>
        <PublicGiftCard {...args} />
      </PublicList>
    );
  },
};

/** A received wish stays visible on a public list, muted. */
export const Received: Story = {
  tags: ["!dev"],
  args: { gift: publicGift({ status: "CLOSED" }) },
  render: function ReceivedStory(args) {
    return (
      <PublicList>
        <PublicGiftCard {...args} />
      </PublicList>
    );
  },
};

/** The server hid the holder's name: the lock still marks the wish (D-77). */
export const ReservedNameHidden: Story = {
  tags: ["!dev"],
  args: { gift: publicGift({ status: "RESERVED", reservedBy: null }) },
  render: function ReservedNameHiddenStory(args) {
    return (
      <PublicList>
        <PublicGiftCard {...args} />
      </PublicList>
    );
  },
};

/** A long holder name at 360 px: the name link wraps and nothing is cut. */
export const ReservedLongNameNarrow: Story = {
  tags: ["!dev"],
  args: {
    gift: publicGift({
      status: "RESERVED",
      reservedBy: {
        id: "user-2",
        nick: "anna-konstantinovna",
        displayName: "Анна Константиновна Преображенская",
      },
    }),
  },
  render: function ReservedLongNameNarrowStory(args) {
    return (
      <PublicList>
        <PublicGiftCard {...args} />
      </PublicList>
    );
  },
  globals: { viewport: { value: "w360" } },
};

/** Two tag places over the photo: four tags read as the first tag and «+3», like on the owner's card. */
export const ManyTags: Story = {
  tags: ["!dev"],
  args: {
    gift: publicGift({
      tags: [
        { catalogId: "tag-home", label: "Дом" },
        { catalogId: "tag-cozy", label: "Уют" },
        { catalogId: "tag-winter", label: "Зима" },
        { catalogId: null, label: "На день рождения" },
      ],
    }),
  },
  render: function ManyTagsStory(args) {
    return (
      <PublicList>
        <PublicGiftCard {...args} />
      </PublicList>
    );
  },
};

/** A long title, a long description and a long first tag at 360 px: both texts stop at two lines. */
export const LongCopyNarrow: Story = {
  tags: ["!dev"],
  args: {
    gift: publicGift({
      title: "Плед из шерсти мериноса с длинной бахромой и подогревом для холодных вечеров",
      description:
        "Очень длинное описание подарка на несколько строк: чем он хорош, почему именно этот цвет и размер и как его будут беречь долгие годы после праздника",
      tags: [
        { catalogId: null, label: "Для уютных вечеров вдвоём" },
        { catalogId: "tag-home", label: "Дом" },
      ],
    }),
  },
  render: function LongCopyNarrowStory(args) {
    return (
      <PublicList>
        <PublicGiftCard {...args} />
      </PublicList>
    );
  },
  globals: { viewport: { value: "w360" } },
};
