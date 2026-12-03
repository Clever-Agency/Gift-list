import type { Meta, StoryObj } from "@storybook/react";
import { YStack } from "@tamagui/stacks";
import { useEffect, useState, type ComponentType } from "react";
import { propDoc } from "../../../.storybook/argTypes";
import { BirthdayPicker, type BirthdayPickerProps, type BirthdayValue } from "./birthday-picker";

/** The catalog copy is a fixture, not a product string (`packages/ui` has no translations). */
function noop() {}

/** The month buttons take the nominative (the same names `Intl` gives, capitalised here). */
const MONTHS = [
  "Январь",
  "Февраль",
  "Март",
  "Апрель",
  "Май",
  "Июнь",
  "Июль",
  "Август",
  "Сентябрь",
  "Октябрь",
  "Ноябрь",
  "Декабрь",
] as const;

/** The saved value is a phrase, so it takes the genitive. */
const MONTHS_GENITIVE = [
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря",
] as const;

function formatValue(value: BirthdayValue): string {
  return `${value.day} ${MONTHS_GENITIVE[value.month - 1]}`;
}

/** The ready-made message the «есть ошибка» handle stands in. */
const BIRTHDAY_ERROR = "Выберите день и месяц дня рождения";

/** Stable fixtures: an inline object would re-seed the local state on every render. */
const FEBRUARY_29: BirthdayValue = { day: 29, month: 2 };
const NOVEMBER_14: BirthdayValue = { day: 14, month: 11 };

/**
 * The birthday field props plus the «есть ошибка» handle: the error is a fixture,
 * so the panel turns a switch instead of typing a made-up validation string. The
 * cast on `component` below is what lets the Docs controls and the story args see
 * the handle; the component itself stays unchanged.
 */
type BirthdayPickerCatalogProps = BirthdayPickerProps & { hasError: boolean };

/**
 * `BirthdayPicker` (`DESIGN.md` → BirthdayPicker, D-73): the «День рождения» field
 * of `/settings/personal`. It saves a day and a month, never a year — the system
 * date picker always asks for one, so this is the deliberate exception to «use the
 * system picker». 29 February is a real answer here.
 *
 * The field is a button: pressing it opens a `Dialog` (`layout="detail"`) with the
 * months as chips and, once a month is chosen, the days of that month. «Готово»
 * saves the pair, «Очистить» removes it, the cross and Esc change nothing. Month
 * and day are radio groups, so a keyboard and a screen reader reach every value:
 * Tab to the field, Enter to open, Tab to a chip, Enter to choose.
 *
 * Copy arrives in props (`months`, `emptyLabel`, `monthLabel`, `dayLabel`, …):
 * `packages/ui` has no translations (AD-17). The sandbox keeps the value locally,
 * so a confirmed pair really appears on the button.
 *
 * A layer inside a story runs in its own iframe (`docs.story.inline: false`): its
 * scrim paints over the whole document, so an inline open layer would cover the
 * description and the neighbouring showcases.
 */
const meta = {
  title: "UI/BirthdayPicker",
  component: BirthdayPicker as ComponentType<BirthdayPickerCatalogProps>,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: `
The field saves only a day and a month (D-73). The year is a separate optional field of the screen, so 29 February stays selectable here: February always offers 29 days.

What is not a prop:

- \`value\` is \`{ day, month }\` or \`null\`; the field is controlled, the screen owns the value.
- An invalid pair (30 February, 31 April) is treated as empty: the button shows \`emptyLabel\` and the layer starts with no month chosen.
- A day can be chosen only after a month: the layer shows \`monthFirstLabel\` until then, and changing to a shorter month drops a day that does not exist there.
- «Готово» stays disabled until both parts are chosen; «Очистить» exists only while a saved value is shown.
- \`months\` is twelve month names in calendar order, as the buttons read them. \`formatValue\` turns the saved pair into the phrase on the button, e.g. «29 февраля» — the screen keeps the declension in its translations.
- Hover, focus and press are CSS states, not props: hover a chip, press Tab through the field and the layer, hold a press.
        `.trim(),
      },
      story: { inline: false, iframeHeight: "560px" },
    },
  },
  argTypes: {
    label: propDoc({
      description: "The visible label of the field; also the default heading of the layer.",
      type: "string",
      required: true,
      control: "text",
    }),
    value: propDoc({
      description:
        "The saved pair `{ day, month }`, or `null`. The sandbox keeps it locally, so a confirmed pair appears on the button.",
      type: "BirthdayValue | null",
      required: true,
      control: false,
    }),
    onChange: propDoc({
      description:
        "The confirmed pair, or `null` from «Очистить»; the caller owns the value.",
      type: "(value: BirthdayValue | null) => void",
      required: true,
      control: false,
    }),
    months: propDoc({
      description:
        "Twelve month names in calendar order, as the chips read them (nominative, e.g. «Январь»). Copy comes from the screen's translations.",
      type: "readonly string[]",
      required: true,
      control: false,
    }),
    emptyLabel: propDoc({
      description: "The text of the button while no birthday is saved, e.g. «Выбрать».",
      type: "string",
      required: true,
      control: "text",
    }),
    accessibleLabel: propDoc({
      description:
        "The accessible name of the trigger when the visible label alone is ambiguous; the value is appended after a colon.",
      type: "string",
      control: "text",
    }),
    title: propDoc({
      description: "The heading of the layer; defaults to `label`.",
      type: "string",
      control: "text",
    }),
    monthLabel: propDoc({
      description: "The accessible name and the heading of the month group, e.g. «Месяц».",
      type: "string",
      required: true,
      control: "text",
    }),
    dayLabel: propDoc({
      description: "The accessible name and the heading of the day group, e.g. «День».",
      type: "string",
      required: true,
      control: "text",
    }),
    monthFirstLabel: propDoc({
      description:
        "Shown in the layer before a month is chosen: the days appear only with a month, e.g. «Сначала выберите месяц».",
      type: "string",
      required: true,
      control: "text",
    }),
    doneLabel: propDoc({
      description:
        "The confirm action of the layer, e.g. «Готово». Disabled until a day and a month are chosen.",
      type: "string",
      required: true,
      control: "text",
    }),
    clearLabel: propDoc({
      description:
        "The clear action of the layer, e.g. «Очистить». Shown only while a saved value exists; the field can be emptied because the birthday is optional.",
      type: "string",
      control: "text",
    }),
    closeLabel: propDoc({
      description:
        "The accessible name of the close cross, e.g. «Закрыть». Without it the layer has no cross and closes with Esc, a scrim press or the system back.",
      type: "string",
      control: "text",
    }),
    formatValue: propDoc({
      description:
        "The saved pair as the phrase on the button, e.g. «29 февраля»; the screen keeps the declension in its translations. Defaults to «day month».",
      type: "(value: BirthdayValue) => string",
      control: false,
    }),
    hint: propDoc({
      description:
        "A permanent line under the field in `muted-foreground`, e.g. who sees the birthday. An error replaces it.",
      type: "string",
      control: "text",
    }),
    error: propDoc({
      description:
        "A validation error from the screen: shown in `destructive` under the field, announced with `role=\"alert\"` and linked to the button. An error replaces the hint. The «есть ошибка» handle stands a ready-made message in.",
      type: "string",
      control: false,
    }),
    testID: propDoc({
      description: "A stable handle for tests; reaches the web DOM as `data-testid`.",
      type: "string",
      control: "text",
    }),
    hasError: {
      name: "есть ошибка",
      description:
        "Ручка каталога: показать готовое сообщение об ошибке вместо подсказки.",
      control: "boolean",
      table: {
        category: "Ручки каталога",
        type: { summary: "boolean" },
        defaultValue: { summary: "false" },
      },
    },
  },
  args: {
    label: "День рождения",
    value: null,
    onChange: noop,
    months: MONTHS,
    emptyLabel: "Выбрать",
    monthLabel: "Месяц",
    dayLabel: "День",
    monthFirstLabel: "Сначала выберите месяц",
    doneLabel: "Готово",
    clearLabel: "Очистить",
    closeLabel: "Закрыть",
    formatValue,
    hint: "Друзья увидят день и месяц, но не год",
    testID: "birthday",
    hasError: false,
  },
} satisfies Meta<BirthdayPickerCatalogProps>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * The sandbox: press the field, choose a month, choose a day and press «Готово» —
 * the button really shows the picked pair, and «Очистить» really removes it. The
 * copy props and «есть ошибка» are in the panel.
 */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const { hasError, value: initial, ...fieldArgs } = args;
    const [value, setValue] = useState<BirthdayValue | null>(initial);

    useEffect(
      function syncValueFromControls() {
        setValue(initial);
      },
      [initial],
    );

    return (
      <YStack width={360} maxWidth="100%">
        <BirthdayPicker
          {...fieldArgs}
          value={value}
          onChange={setValue}
          error={hasError ? BIRTHDAY_ERROR : undefined}
        />
      </YStack>
    );
  },
};

/** No birthday saved: the button reads «Выбрать». */
export const Empty: Story = {
  tags: ["!dev"],
  render: function EmptyStory(args) {
    return <BirthdayField {...args} />;
  },
};

/** A saved birthday, 29 February: the button carries the phrase from `formatValue`. */
export const Saved: Story = {
  tags: ["!dev"],
  render: function SavedStory(args) {
    return <BirthdayField {...args} value={FEBRUARY_29} />;
  },
};

/** The error replaces the hint, turns the message red and is read as an alert. */
export const WithError: Story = {
  tags: ["!dev"],
  render: function WithErrorStory(args) {
    return <BirthdayField {...args} hint={undefined} error={BIRTHDAY_ERROR} />;
  },
};

/**
 * The keyboard path the web supports: Tab to the field, Enter to open, Tab through
 * the month and day chips, Enter to choose, then «Готово». The story puts focus on
 * the field, so the ring is visible; the layer is opened by the same Enter.
 */
export const Keyboard: Story = {
  tags: ["!dev"],
  render: function KeyboardStory(args) {
    return <BirthdayField {...args} value={NOVEMBER_14} />;
  },
  play: function focusField({ canvasElement }) {
    canvasElement.querySelector<HTMLElement>("[data-testid='birthday-trigger']")?.focus();
  },
};

/**
 * The open layer: February with its 29 days, and the 29th already chosen. The play
 * function presses the field, so the catalog shows the real layer rather than a
 * picture of it.
 */
export const OpenLayer: Story = {
  tags: ["!dev"],
  parameters: { docs: { story: { iframeHeight: "640px" } } },
  render: function OpenLayerStory(args) {
    return <BirthdayField {...args} value={FEBRUARY_29} />;
  },
  play: async function openTheLayer({ canvasElement }) {
    canvasElement.querySelector<HTMLElement>("[data-testid='birthday-trigger']")?.click();
    await new Promise(function waitForLayer(resolve) {
      setTimeout(resolve, 100);
    });
  },
};

/** A long Cyrillic label and hint at 360 px: the field and the layer wrap without horizontal scroll. */
export const LongCyrillicNarrow: Story = {
  tags: ["!dev"],
  args: {
    label: "День рождения, который увидят друзья и подписчики",
    hint: "День и месяц видны по настройке «Кто видит мои данные», год не показывается никому",
  },
  render: function LongCyrillicNarrowStory(args) {
    return <BirthdayField {...args} width={328} />;
  },
  globals: { viewport: { value: "w360" } },
};

/** The field in a 360 px column, as the form draws it; the layer opens over the iframe. */
function BirthdayField({
  hasError,
  error,
  value,
  onChange,
  width = 360,
  ...fieldArgs
}: BirthdayPickerCatalogProps & { width?: number }) {
  const [saved, setSaved] = useState<BirthdayValue | null>(value);

  useEffect(
    function syncSaved() {
      setSaved(value);
    },
    [value],
  );

  return (
    <YStack width={width} maxWidth="100%">
      <BirthdayPicker
        {...fieldArgs}
        value={saved}
        onChange={onChange === noop ? setSaved : onChange}
        error={error ?? (hasError ? BIRTHDAY_ERROR : undefined)}
      />
    </YStack>
  );
}

BirthdayField.displayName = "BirthdayField";
