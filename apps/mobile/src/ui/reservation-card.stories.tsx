import type { Meta, StoryObj } from "@storybook/react";
import type { ReservationCard as ReservationCardData } from "@gift-list/contracts";
import { YStack } from "@gift-list/ui";
import { ReservationCard, type ReservationCardProps } from "./reservation-card";

/**
 * Карточка брони держателя (Story 5.5/5.9, D-56, D-84, `DESIGN.md` → ReservationCard):
 * та же v8-карточка желания — фото или заглушка 4:5, поверх фото вместо тегов
 * чип-дата «до DD.MM.YYYY», — название и описание по две строки, цена, подпись
 * этапа («Срок истёк», «Подарено») и чип «Куплено». Под карточкой — «для @ник»
 * ссылкой, затем действия. Поверх фото — сердечко в форму с предзаполнением
 * (D-75); оно есть только пока желание доступно (`canOpenGift`). Ссылка на деталь
 * и цена — тоже только при `canOpenGift`; в `GIVEN` и после Срока продления нет
 * (CLE-124/S9b-3).
 */
const meta = {
  title: "App/ReservationCard",
  component: ReservationCard,
  tags: ["autodocs"],
  // Карточка стоит в колонке страницы: кадр каталога не должен сужать её сам.
  parameters: { layout: "fullscreen" },
  globals: { viewport: { value: "w360" } },
} satisfies Meta<typeof ReservationCard>;

export default meta;

type Story = StoryObj<typeof meta>;

function noop() {}

/** Плитка 4:5 с картинкой того же кадра, что у `UI/WishCard`. */
const PHOTO =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E8DFD2"/><stop offset="1" stop-color="#B9C6D6"/></linearGradient></defs><rect width="320" height="400" fill="url(#g)"/><circle cx="160" cy="150" r="64" fill="#FFFEFB" opacity=".72"/><path d="M0 330h320v70H0z" fill="#6D7C8F" opacity=".28"/></svg>',
  );

function sample(overrides: Partial<ReservationCardData> = {}): ReservationCardData {
  return {
    giftId: "gift-1",
    titleSnapshot: "Плед из шерсти мериноса",
    status: "RESERVED",
    ownerNick: "anya",
    dueAt: "2026-12-01",
    phase: "ACTIVE",
    bought: false,
    holderVisibleToOwner: false,
    holderVisibleToOthers: true,
    description: null,
    priceAmount: null,
    priceCurrency: null,
    photoUrl: null,
    canOpenGift: true,
    ...overrides,
  };
}

/** The props every story shares; each story changes the card or one state. */
const base = {
  card: sample(),
  timeZone: "Europe/Minsk",
  // Колонка сетки на телефоне 360 px: две карточки и gap.
  width: 164,
  onOpenGift: noop,
  onMenu: noop,
  onExtend: noop,
  onGiven: noop,
  onBoughtChange: noop,
  onVisibilityChange: noop,
} satisfies ReservationCardProps;

/** `ACTIVE`: чип-дата «до DD.MM.YYYY» на фото; нормальный этап не подписан. */
export const Active: Story = {
  args: base,
};

/** Описание в две строки: на карточке — только оно, полный текст — на странице. */
export const WithDescription: Story = {
  tags: ["!dev"],
  args: {
    ...base,
    card: sample({
      description: "Мягкий и тёплый плед крупной вязки, 200×220 см, цвет — молочный",
    }),
  },
};

/** Фото на плитке и описание: вид карточки после ARCH-A18 (сейчас `photoUrl` — `null`). */
export const WithPhoto: Story = {
  tags: ["!dev"],
  args: {
    ...base,
    card: sample({
      photoUrl: PHOTO,
      description: "Мягкий и тёплый плед крупной вязки, 200×220 см",
    }),
  },
};

/** `AWAITING_GIVER`: «Срок истёк», «Подарил» и «Снять бронь» остаются, продления нет. */
export const AwaitingGiver: Story = {
  tags: ["!dev"],
  args: { ...base, card: sample({ phase: "AWAITING_GIVER" }) },
};

/** `AWAITING_OWNER`: тоже «Срок истёк» — владельца больше ни о чём не спрашивают. */
export const AwaitingOwner: Story = {
  args: { ...base, card: sample({ phase: "AWAITING_OWNER" }) },
};

/** `GIVEN`: «Подарено»; «Подарил» и «Продлить до…» не предлагаются (Story 5.7). */
export const Given: Story = {
  tags: ["!dev"],
  args: { ...base, card: sample({ phase: "GIVEN" }) },
};

/** Флаг «Купил»: чип «Куплено» и включённый переключатель. */
export const Bought: Story = {
  tags: ["!dev"],
  args: { ...base, card: sample({ bought: true }) },
};

/** Переключатель «Показывать другим гостям, что дарю я» выключен. */
export const VisibilityOff: Story = {
  tags: ["!dev"],
  args: { ...base, card: sample({ holderVisibleToOthers: false }) },
};

/** `canOpenGift = false`: карточки-кнопки и цены нет, действия на месте (A-14, D-64.7). */
export const WithoutLink: Story = {
  tags: ["!dev"],
  args: { ...base, card: sample({ canOpenGift: false }) },
};

/** Цена — текущая цена желания, тем же форматтером, что у карточки желания. */
export const WithPrice: Story = {
  tags: ["!dev"],
  args: { ...base, card: sample({ priceAmount: 250000, priceCurrency: "RUB" }) },
};

/** Запрос карточки в полёте: все действия заняты. */
export const Busy: Story = {
  tags: ["!dev"],
  args: { ...base, busy: true },
};

/** Длинная кириллица на 360 px: название и описание в две строки, кнопки не переполняются. */
export const LongCyrillicNarrow: Story = {
  tags: ["!dev"],
  args: {
    ...base,
    card: sample({
      titleSnapshot: "Сертификат на мастер-класс по керамике для двоих",
      description:
        "Два часа за гончарным кругом с мастером, все материалы и обжиг включены, забрать работу можно через неделю",
    }),
  },
};

/** Широкая колонка (medium): карточка тянется по колонке страницы. */
export const Medium: Story = {
  tags: ["!dev"],
  args: { ...base, width: 320 },
  globals: { viewport: { value: "w768" } },
  render: function MediumStory() {
    return (
      <YStack padding="$page-gutter" width="100%" maxWidth={640}>
        <ReservationCard {...base} width={320} />
      </YStack>
    );
  },
};
