import type { Meta, StoryObj } from "@storybook/react";
import { GiftCardMenu } from "./gift-card-menu";

/**
 * Story 5.3: меню ⋯ карточки владельца. У открытого и забронированного желания
 * в нём «Отметить полученным», у закрытого — «Вернуть в открытые · ещё N мин»
 * (только пока окно открыто), «Хочу ещё такой» и «Удалить». Слой — тот же
 * `Dialog`, что у меню архива; пункты идут нейтральными строками меню в один
 * столбец, «Удалить» коралловое, последнее и после разделителя.
 *
 * Story 5.9: то же меню у брони — «Купил», «Подарил», «Продлить до…» и
 * переключатель-пункт «Показывать другим гостям, что дарю я» (D-80). Пункт-действие
 * отдаётся экрану, переключатель меняет значение на месте и меню не закрывает.
 */
const meta = {
  title: "App/GiftCardMenu",
  component: GiftCardMenu,
  tags: ["autodocs"],
  parameters: {
    // A layer paints its scrim over the whole document: on the Docs page every
    // showcase runs in its own iframe, so an open menu stays inside its frame.
    docs: { story: { inline: false, iframeHeight: "420px" } },
  },
  args: {
    open: true,
    title: "Плед из шерсти мериноса",
    closeLabel: "Закрыть",
    onClose: function close() {},
    onClosed: function closed() {},
    onSelect: function select() {},
  },
  globals: { viewport: { value: "w360" } },
} satisfies Meta<typeof GiftCardMenu>;

export default meta;

type Story = StoryObj<typeof meta>;

function noop() {}

/** Открытое или забронированное желание: единственный пункт — «Отметить полученным». */
export const ActiveWish: Story = {
  args: {
    actions: [{ key: "received", label: "Отметить полученным", onPress: noop }],
  },
};

/** Закрытое желание в окне отмены: возврат с остатком минут, копия и удаление. */
export const ClosedWishInWindow: Story = {
  tags: ["!dev"],
  args: {
    actions: [
      { key: "undo", label: "Вернуть в открытые · ещё 7 мин", onPress: noop },
      { key: "copy", label: "Хочу ещё такой", onPress: noop },
      { key: "delete", label: "Удалить", destructive: true, onPress: noop },
    ],
  },
};

/** Окно вышло: пункта возврата нет, копия и удаление остаются. */
export const ClosedWishExpired: Story = {
  tags: ["!dev"],
  args: {
    actions: [
      { key: "copy", label: "Хочу ещё такой", onPress: noop },
      { key: "delete", label: "Удалить", destructive: true, onPress: noop },
    ],
  },
};

/** Меню брони (Story 5.9): действия в ⋮, видимость — переключателем-пунктом. */
export const ReservationMenu: Story = {
  args: {
    title: "Плед из шерсти мериноса",
    actions: [
      { key: "bought", label: "Купил", onPress: noop },
      { key: "given", label: "Подарил", onPress: noop },
      { key: "extend", label: "Продлить до…", onPress: noop },
      {
        key: "visibility",
        kind: "switch",
        label: "Показывать другим гостям, что дарю я",
        checked: true,
        onChange: noop,
      },
    ],
  },
};

/** После «Купил»: пункта «Купил» в меню нет, на карточке — чип «Куплено» (D-80). */
export const ReservationMenuBought: Story = {
  tags: ["!dev"],
  args: {
    title: "Плед из шерсти мериноса",
    actions: [
      { key: "given", label: "Подарил", onPress: noop },
      { key: "extend", label: "Продлить до…", onPress: noop },
      {
        key: "visibility",
        kind: "switch",
        label: "Показывать другим гостям, что дарю я",
        checked: false,
        onChange: noop,
      },
    ],
  },
};

/** `GIVEN`: «Подарил» и продления нет — остаются «Купил» и видимость (Story 5.7/5.9). */
export const ReservationMenuGiven: Story = {
  tags: ["!dev"],
  args: {
    title: "Плед из шерсти мериноса",
    actions: [
      { key: "bought", label: "Купил", onPress: noop },
      {
        key: "visibility",
        kind: "switch",
        label: "Показывать другим гостям, что дарю я",
        checked: true,
        onChange: noop,
      },
    ],
  },
};

/** Запрос карточки в полёте: пункты и переключатель заняты, меню не обещает нажатия. */
export const ReservationMenuBusy: Story = {
  tags: ["!dev"],
  args: {
    title: "Плед из шерсти мериноса",
    actions: [
      { key: "bought", label: "Купил", onPress: noop, disabled: true },
      { key: "given", label: "Подарил", onPress: noop, disabled: true },
      { key: "extend", label: "Продлить до…", onPress: noop, disabled: true },
      {
        key: "visibility",
        kind: "switch",
        label: "Показывать другим гостям, что дарю я",
        checked: true,
        onChange: noop,
        disabled: true,
      },
    ],
  },
};

/** Длинное название желания на 360 px: заголовок слоя переносится. */
export const NarrowLongTitle: Story = {
  tags: ["!dev"],
  args: {
    title: "Плед из шерсти мериноса с длинной бахромой и подогревом для холодных вечеров",
    actions: [
      { key: "copy", label: "Хочу ещё такой", onPress: noop },
      { key: "delete", label: "Удалить", destructive: true, onPress: noop },
    ],
  },
  globals: { viewport: { value: "w360" } },
};

/** Слой закрыт: пунктов нет, экран убирает меню. */
export const Hidden: Story = {
  args: { open: false, actions: [] },
};
