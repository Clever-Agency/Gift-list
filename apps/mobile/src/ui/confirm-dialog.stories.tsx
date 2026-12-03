import type { Meta, StoryObj } from "@storybook/react";
import { ConfirmDialog } from "./confirm-dialog";

/**
 * The one dialog of a form (`DESIGN.md` → BottomSheet / Dialog), in three modes:
 * a confirmation (`alertdialog`, initial focus on «Отмена»), an irreversible action
 * (the same alertdialog with the fixed sentence «Отменить это действие будет нельзя.»
 * from the catalogue) and the discard step inside the form («Сохранить» /
 * «Не сохранять» / close cross). The confirmation is coral
 * (`confirmTone="destructive"`, the default) for a loss and a regular primary
 * button (`confirmTone="primary"`) for an action that loses nothing, e.g. closing a
 * wish; the irreversible variant is always coral. `visible={false}` renders nothing;
 * `busy` disables the confirmation and drops a second press in the same frame.
 */
const meta = {
  title: "App/ConfirmDialog",
  component: ConfirmDialog,
  tags: ["autodocs"],
  parameters: {
    // The layer paints a scrim over the whole document; on the Docs page every
    // showcase runs in its own iframe, so an open confirm stays inside its frame.
    docs: { story: { inline: false, iframeHeight: "480px" } },
  },
} satisfies Meta<typeof ConfirmDialog>;

export default meta;

type Story = StoryObj<typeof meta>;

function noop() {}

/** «Удалить «…»?» — the destructive confirmation, focus on the safe «Отмена». */
export const DeleteConfirm: Story = {
  args: {
    visible: true,
    title: "Удалить «Плед из шерсти мериноса»?",
    body: "Желание исчезнет из вишлиста. Это нельзя отменить.",
    confirmLabel: "Удалить",
    cancelLabel: "Отмена",
    onConfirm: noop,
    onCancel: noop,
    onClosed: noop,
  },
};

/**
 * «Купил» (D-80): the irreversible mark. The question names the wish, the fixed
 * sentence «Отменить это действие будет нельзя.» comes from the catalogue, and the
 * coral confirmation sits next to «Отмена», which takes the initial focus.
 */
export const IrreversibleConfirm: Story = {
  args: {
    visible: true,
    variant: "irreversible",
    title: "Купил «Плед из шерсти мериноса»?",
    confirmLabel: "Купил",
    cancelLabel: "Отмена",
    onConfirm: noop,
    onCancel: noop,
    onClosed: noop,
  },
};

/** The irreversible step at 360 px: the question wraps, the sentence is not clipped. */
export const IrreversibleNarrow: Story = {
  tags: ["!dev"],
  args: {
    visible: true,
    variant: "irreversible",
    title: "Подарил «Плед из шерсти мериноса с длинной бахромой и подогревом»?",
    confirmLabel: "Подарил",
    cancelLabel: "Отмена",
    onConfirm: noop,
    onCancel: noop,
    onClosed: noop,
  },
  globals: { viewport: { value: "w360" } },
};

/** The request is running: the confirm is busy and a second press is dropped. */
export const DeleteBusy: Story = {
  tags: ["!dev"],
  args: {
    visible: true,
    title: "Удалить «Плед из шерсти мериноса»?",
    body: "Желание исчезнет из вишлиста. Это нельзя отменить.",
    confirmLabel: "Удаляем…",
    cancelLabel: "Отмена",
    busy: true,
    onConfirm: noop,
    onCancel: noop,
    onClosed: noop,
  },
};

/**
 * Narrowing the visibility of an open non-secret wish (D-49): one neutral warning
 * that never mentions a reservation and is the same with a reservation and
 * without one. «Отмена» keeps the visibility as it was.
 */
export const VisibilityWarningConfirm: Story = {
  tags: ["!dev"],
  args: {
    visible: true,
    title: "Изменить, кто видит «Плед из шерсти мериноса»?",
    body: "Кто-то мог уже забронировать или купить этот подарок. Если он перестанет видеть желание, бронь снимется.",
    confirmLabel: "Изменить",
    cancelLabel: "Отмена",
    confirmTone: "primary",
    onConfirm: noop,
    onCancel: noop,
    onClosed: noop,
  },
};

/** The same neutral warning while the single PATCH runs: the confirmation is busy. */
export const VisibilityWarningBusy: Story = {
  tags: ["!dev"],
  args: {
    visible: true,
    title: "Изменить, кто видит «Плед из шерсти мериноса»?",
    body: "Кто-то мог уже забронировать или купить этот подарок. Если он перестанет видеть желание, бронь снимется.",
    confirmLabel: "Изменить",
    cancelLabel: "Отмена",
    confirmTone: "primary",
    busy: true,
    onConfirm: noop,
    onCancel: noop,
    onClosed: noop,
  },
};

/** The same warning at 360 px: the sentence wraps inside the layer, nothing is clipped. */
export const VisibilityWarningNarrow: Story = {
  tags: ["!dev"],
  args: {
    visible: true,
    title: "Изменить, кто видит «Плед из шерсти мериноса»?",
    body: "Кто-то мог уже забронировать или купить этот подарок. Если он перестанет видеть желание, бронь снимется.",
    confirmLabel: "Изменить",
    cancelLabel: "Отмена",
    confirmTone: "primary",
    onConfirm: noop,
    onCancel: noop,
    onClosed: noop,
  },
  globals: { viewport: { value: "w360" } },
};

/**
 * Closing a wish (Story 5.3): the confirmation is a regular primary button —
 * `DESIGN.md` → Colors keeps `destructive` for losses and excludes «закрыт». The
 * window names the wish and nothing about its reservation (D-49); the default
 * focus on the safe «Отмена» stays.
 */
export const CloseWishConfirm: Story = {
  tags: ["!dev"],
  args: {
    visible: true,
    title: "Подарок «Плед из шерсти мериноса» получен?",
    confirmLabel: "Подтвердить",
    cancelLabel: "Отмена",
    confirmTone: "primary",
    onConfirm: noop,
    onCancel: noop,
    onClosed: noop,
  },
};

/** The same close step at 360 px: the title wraps inside the layer. */
export const CloseWishNarrow: Story = {
  tags: ["!dev"],
  args: {
    visible: true,
    title: "Подарок «Плед из шерсти мериноса с длинной бахромой и подогревом» получен?",
    confirmLabel: "Подтвердить",
    cancelLabel: "Отмена",
    confirmTone: "primary",
    onConfirm: noop,
    onCancel: noop,
    onClosed: noop,
  },
  globals: { viewport: { value: "w360" } },
};

/** The discard step of the form: save, give the draft up, or go back with the cross. */
export const DiscardChanges: Story = {
  args: {
    variant: "discard",
    visible: true,
    title: "Сохранить изменения?",
    confirmLabel: "Сохранить",
    declineLabel: "Не сохранять",
    closeLabel: "Закрыть",
    onConfirm: noop,
    onDecline: noop,
    onClose: noop,
    onClosed: noop,
  },
};

/** Long Cyrillic title and body at 360 px: the layer keeps the gutter and wraps. */
export const LongTitleNarrow: Story = {
  tags: ["!dev"],
  args: {
    visible: true,
    title: "Удалить «Плед из шерсти мериноса с длинной бахромой и подогревом»?",
    body: "Желание исчезнет из вишлиста. Это нельзя отменить.",
    confirmLabel: "Удалить",
    cancelLabel: "Отмена",
    onConfirm: noop,
    onCancel: noop,
    onClosed: noop,
  },
  globals: { viewport: { value: "w360" } },
};
