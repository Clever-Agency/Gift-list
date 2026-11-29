import type { Meta, StoryObj } from "@storybook/react";
import type { ComponentProps } from "react";
import { Button, YStack } from "@gift-list/ui";
import { GiftForm } from "./gift-form";
import type { TagCatalogState } from "./use-tag-catalog";

/**
 * The create/edit wish form (`EXPERIENCE.md` → Форма желания, `DESIGN.md` → Форма):
 * title, description, optional link, optional price with its currency, visibility,
 * quantity and the tag picker. Validation runs on submit, not while typing; the
 * first invalid field takes focus and is announced.
 *
 * The copy is the app's own catalogue (`use-intl`), and the fixed tags are the
 * server catalogue fixture below — the form never keeps fixed-tag captions.
 */
function noop() {}

const TAG_CATALOG: TagCatalogState = {
  status: "ready",
  tags: [
    { id: "tag-home", slug: "home", label: "Дом" },
    { id: "tag-cozy", slug: "cozy", label: "Уют" },
    { id: "tag-winter", slug: "winter", label: "Зима" },
    { id: "tag-books", slug: "books", label: "Книги" },
    { id: "tag-travel", slug: "travel", label: "Путешествия" },
  ],
};

/** The form is long and owns the page width: the frame only gives it the gutter. */
function FormFrame(props: ComponentProps<typeof GiftForm>) {
  return (
    <YStack width={328} paddingVertical="$4">
      <GiftForm {...props} />
    </YStack>
  );
}

FormFrame.displayName = "FormFrame";

const meta = {
  title: "App/GiftForm",
  component: GiftForm,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
  args: {
    submitting: false,
    onSubmit: noop,
    submitLabel: "Добавить желание",
    tagCatalog: TAG_CATALOG,
  },
  render: FormFrame,
} satisfies Meta<typeof GiftForm>;

export default meta;

type Story = StoryObj<typeof meta>;

/** A new wish: every field empty, «Добавить желание» at the bottom. */
export const CreateEmpty: Story = {
  globals: { viewport: { value: "w360" } },
};

/** Editing an existing wish: the values are prefilled once and the draft is tracked. */
export const EditPrefilled: Story = {
  args: {
    submitLabel: "Сохранить",
    initialValues: {
      title: "Плед из шерсти мериноса",
      description: "Тёплый, 200 × 140, цвет — овсяный.",
      link: "https://market.example.com/pled",
      priceAmount: 250000,
      priceCurrency: "RUB",
      visibility: "FRIENDS",
      quantity: "SINGLE",
      tags: [
        { catalogId: "tag-home", label: "Дом" },
        { catalogId: "tag-cozy", label: "Уют" },
        { text: "На день рождения" },
      ],
    },
  },
  globals: { viewport: { value: "w360" } },
};

/** Field errors come from the form's own submit: the story presses «Добавить желание». */
export const ValidationErrors: Story = {
  tags: ["!dev"],
  play: pressSubmit,
  globals: { viewport: { value: "w360" } },
};

function pressSubmit({ canvasElement }: { canvasElement: HTMLElement }) {
  const submit = canvasElement.querySelector<HTMLElement>("button[aria-label='Добавить желание']");
  submit?.click();
}

/** A server rejection names one field: the error lands under it and focus moves there. */
export const ServerFieldError: Story = {
  tags: ["!dev"],
  args: {
    initialValues: {
      title: "Плед из шерсти мериноса",
      link: "не-ссылка",
    },
    serverError: { field: "link", message: "VALIDATION" },
  },
  globals: { viewport: { value: "w360" } },
};

/**
 * D-83: a custom text the ADMIN deleted cannot be saved. The server reason has
 * its own sentence at the tag strip («Этот тег недоступен»), not the generic
 * 20-character hint, so the owner knows to remove the chip.
 */
export const DeletedTagError: Story = {
  tags: ["!dev"],
  args: {
    initialValues: {
      title: "Плед из шерсти мериноса",
      tags: [{ text: "Айфон" }],
    },
    serverError: { field: "tags.0.text", reason: "CUSTOM_TAG_DELETED" },
  },
  globals: { viewport: { value: "w360" } },
};

/** A rejection without a field is shown above the submit button. */
export const FormLevelError: Story = {
  tags: ["!dev"],
  args: {
    initialValues: { title: "Плед из шерсти мериноса" },
    serverError: { message: "Не получилось сохранить. Попробуйте ещё раз." },
  },
  globals: { viewport: { value: "w360" } },
};

/** The request is running: the submit is busy, «Отмена» is disabled but stays focusable. */
export const Saving: Story = {
  tags: ["!dev"],
  args: {
    submitting: true,
    submitLabel: "Сохраняем…",
    onCancel: noop,
    initialValues: { title: "Плед из шерсти мериноса" },
  },
  globals: { viewport: { value: "w360" } },
};

/**
 * A closed or archived wish is read-only (CLE-82/S23.3, product clarification t351u):
 * the stored values are visible, nothing can be changed, there is no save button, and
 * one caption covers both states.
 */
export const ReadOnlyArchived: Story = {
  tags: ["!dev"],
  args: {
    submitLabel: "Сохранить",
    readOnly: true,
    onCancel: noop,
    initialValues: {
      title: "Плед из шерсти мериноса",
      description: "Тёплый, 200 × 140, цвет — овсяный.",
      link: "https://market.example.com/pled",
      priceAmount: 250000,
      priceCurrency: "RUB",
      visibility: "FRIENDS",
      quantity: "SINGLE",
      tags: [
        { catalogId: "tag-home", label: "Дом" },
        { text: "На день рождения" },
      ],
    },
  },
  globals: { viewport: { value: "w360" } },
};

/** The edit screen's action row: «Удалить желание», «Отмена» and «Сохранить». */
export const WithDeleteAndCancel: Story = {
  tags: ["!dev"],
  args: {
    submitLabel: "Сохранить",
    initialValues: { title: "Плед из шерсти мериноса" },
    onCancel: noop,
    secondaryAction: <Button label="Удалить желание" variant="destructive" onPress={noop} />,
  },
  globals: { viewport: { value: "w360" } },
};

/** The fixed-tag catalogue is loading: the form stays usable, the strip says so. */
export const TagCatalogLoading: Story = {
  tags: ["!dev"],
  args: { tagCatalog: { status: "loading" } },
  globals: { viewport: { value: "w360" } },
};

/** The catalogue failed: selected tags stay, a retry is offered. */
export const TagCatalogError: Story = {
  tags: ["!dev"],
  args: {
    tagCatalog: { status: "error" },
    onRetryTagCatalog: noop,
    initialValues: {
      title: "Плед из шерсти мериноса",
      tags: [{ catalogId: "tag-home", label: "Дом" }],
    },
  },
  globals: { viewport: { value: "w360" } },
};

/** The server has no fixed tags yet: only «Свой тег» is offered. */
export const TagCatalogEmpty: Story = {
  tags: ["!dev"],
  args: {
    tagCatalog: { status: "ready", tags: [] },
    onRetryTagCatalog: noop,
  },
  globals: { viewport: { value: "w360" } },
};

/** «Свой тег» opens its field: the story presses the real chip. */
export const CustomTagEditor: Story = {
  tags: ["!dev"],
  play: openCustomTag,
  globals: { viewport: { value: "w360" } },
};

function openCustomTag({ canvasElement }: { canvasElement: HTMLElement }) {
  const trigger = canvasElement.querySelector<HTMLElement>("[data-testid='custom-tag-trigger']");
  trigger?.click();
}

/**
 * A wish saved before the tag limits (D-66): six tags open exactly as stored,
 * and the save asks to shorten the set to five before anything is sent.
 */
export const LegacyTagsOverLimit: Story = {
  tags: ["!dev"],
  play: pressSubmit,
  args: {
    initialValues: {
      title: "Плед из шерсти мериноса",
      tags: [
        { catalogId: "tag-home", label: "Дом" },
        { catalogId: "tag-cozy", label: "Уют" },
        { catalogId: "tag-winter", label: "Зима" },
        { catalogId: "tag-books", label: "Книги" },
        { catalogId: "tag-travel", label: "Путешествия" },
        { text: "на день рождения" },
      ],
    },
  },
  globals: { viewport: { value: "w360" } },
};

/**
 * A stored custom tag longer than 20 characters (D-66): the chip is marked,
 * its message names the 20-character limit, and the save waits for a fix.
 */
export const LegacyLongTag: Story = {
  tags: ["!dev"],
  play: pressSubmit,
  args: {
    initialValues: {
      title: "Плед из шерсти мериноса",
      tags: [
        { text: "для уютных вечеров вдвоём" },
        { catalogId: "tag-home", label: "Дом" },
      ],
    },
  },
  globals: { viewport: { value: "w360" } },
};

/** Long Cyrillic values everywhere at 360 px: labels, hints and chips wrap, not clip. */
export const LongValuesNarrow: Story = {
  tags: ["!dev"],
  args: {
    submitLabel: "Сохранить",
    initialValues: {
      title: "Плед из шерсти мериноса с длинной бахромой и подогревом",
      description:
        "Тёплый, 200 × 140, цвет — овсяный. Хочется именно такой, с бахромой по краю, чтобы укрываться на диване холодными вечерами.",
      link: "https://market.example.com/пледы/меринос/овсяный-с-бахромой",
      priceAmount: 1250050,
      priceCurrency: "RUB",
      visibility: "FRIENDS",
      quantity: "SINGLE",
      tags: [
        { catalogId: "tag-home", label: "Дом" },
        { text: "Для уютных вечеров вдвоём" },
        { catalogId: "tag-winter", label: "Зима" },
      ],
    },
  },
  globals: { viewport: { value: "w360" } },
};
