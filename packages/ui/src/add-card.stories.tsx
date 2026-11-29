import type { Meta, StoryObj } from "@storybook/react";
import { XStack, YStack } from "@tamagui/stacks";
import type { ComponentType } from "react";
import { propDoc } from "../../../.storybook/argTypes";
import { AddCard, type AddCardProps } from "./add-card";
import { Text } from "./text";
import { WishCard } from "./wish-card";

/** The catalog copy is a fixture, not a product string (`packages/ui` has no translations). */
function noop() {}

/**
 * The «+» card of v8 (`DESIGN.md` → AddCard, D-84): the first card of the owner's
 * wishlist, with the form and the size of `WishCard` — the same 4:5 plate with radius
 * 16, now a 2 px dashed `$border-strong` frame, the `Plus` mark of the photo
 * placeholders in the middle and the caption under the plate in the title slot.
 *
 * The whole card is one target: hover darkens the dashed frame, press dims it to
 * 90 %, focus draws the ring outside the plate. There is no second «Добавить желание»
 * button — the card is the only way to create a wish (D-84).
 */
const meta = {
  title: "UI/AddCard",
  component: AddCard as ComponentType<AddCardProps>,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: `
The «+» placeholder of the wish grid: the same cell as \`WishCard\` — a 4:5 plate with radius 16 and the caption under it — but the plate is a 2 px dashed \`border-strong\` frame with the \`Plus\` mark of the photo placeholders in the middle.

What is not a prop:

- The real screen is «Мой вишлист» (\`apps/mobile/app/(app)/(tabs)/index.tsx\`): it puts the card in the first cell of \`CardGridList\`, passes the translated caption and opens \`/gifts/new\`; there is no other composer button on the screen.
- The grid passes the width, as it does for every card of a row; without it the card fills its parent.
- The whole card is one control: hover darkens the dashed frame to \`foreground\`, press dims it to 90 %, focus draws the \`$ring\` ring outside the plate.
- \`href\` makes the card a real \`<a href>\` on the web; the phone takes \`onPress\` from the router.
- On the web \`onPress\` receives the click event: the screen passes \`pressLink(href)\` (\`apps/mobile/src/navigation/link-press.ts\`), so a plain left click goes through the router and the SPA is not reloaded, while Ctrl/Cmd/middle click stays with the browser:

\`\`\`tsx
<AddCard
  label={t("gift.add")}
  href="/gifts/new"
  onPress={pressLink("/gifts/new")}
/>
\`\`\`
- There is no second «Добавить желание» button anywhere: this card is the only way to create a wish (D-84).
        `.trim(),
      },
    },
  },
  argTypes: {
    label: propDoc({
      description:
        "The visible caption under the plate and the accessible name, e.g. «Добавить желание». Comes from the caller, already translated.",
      type: "string",
      required: true,
      control: "text",
    }),
    onPress: propDoc({
      description:
        "Opens the new-wish form. The sandbox always stands a `noop` in. On the web it receives the click event: the screen passes `pressLink(href)` (`apps/mobile/src/navigation/link-press.ts`), so a plain left click goes through the router without reloading the SPA.",
      type: "(event?: unknown) => void",
      control: false,
    }),
    href: propDoc({
      description:
        "A navigation target: on the web the card becomes a real `<a href>`; a phone uses `onPress` with the router.",
      type: "string",
      control: "text",
    }),
    width: propDoc({
      description:
        "The card width in px, or a CSS size. The grid passes the same width to every card of a row; without it the card fills the parent.",
      type: "number | string",
      control: "number",
    }),
    listItem: propDoc({
      description:
        "Whether the card is the `listitem` of the surrounding `role=\"list\"`. `false` when the wrapper of the cell carries the role.",
      type: "boolean",
      defaultValue: "true",
    }),
    testID: propDoc({
      description: "A stable handle for tests; reaches the web DOM as `data-testid`.",
      type: "string",
      control: "text",
    }),
  },
  args: {
    label: "Добавить желание",
    width: 240,
    listItem: true,
    testID: "add",
  },
} satisfies Meta<AddCardProps>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * The sandbox: edit the caption and the width; `onPress` is always in, so hover, press
 * and the keyboard ring are live.
 */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    return <AddCard {...args} onPress={noop} />;
  },
};

/** The usual place: the first cell of the owner's wish grid, next to the wishes. */
export const InGrid: Story = {
  render: function InGridStory() {
    const wishes = [
      { title: "Плед из овечьей шерсти", price: "2 500 ₽" },
      { title: "Настольная лампа с тёплым светом", price: "4 900 ₽" },
    ];
    return (
      <XStack flexWrap="wrap" gap="$grid-gap" width={560} maxWidth="100%">
        <AddCard label="Добавить желание" width={272} onPress={noop} />
        {wishes.map(function wish(item) {
          return (
            <WishCard
              key={item.title}
              title={item.title}
              price={item.price}
              width={272}
              onPress={noop}
              pressLabel={`${item.title}, ${item.price}`}
            />
          );
        })}
      </XStack>
    );
  },
};

/** A long caption: two lines under the plate, the frame keeps its size. */
export const LongLabel: Story = {
  tags: ["!dev"],
  args: { label: "Добавить желание в мой вишлист на день рождения" },
  render: function LongLabelStory(args) {
    return <AddCard {...args} onPress={noop} />;
  },
};

/** At 360 px two cards fit with the page gutter and the gap; the caption wraps. */
export const Narrow: Story = {
  tags: ["!dev"],
  args: { label: "Добавить желание", width: 156, onPress: noop },
  render: function NarrowStory(args) {
    return (
      <XStack gap="$grid-gap" width="100%">
        <AddCard {...args} />
        <WishCard
          title="Плед из овечьей шерсти"
          price="2 500 ₽"
          width={156}
        />
      </XStack>
    );
  },
  globals: { viewport: { value: "w360" } },
};

/** With `href` the card is a real link to the new-wish form. */
export const Link: Story = {
  tags: ["!dev"],
  args: { href: "/gifts/new" },
  render: function LinkStory(args) {
    return <AddCard {...args} />;
  },
};

/** The caption text is only the label of the control: the dashed plate stays empty. */
export const Caption: Story = {
  tags: ["!dev"],
  render: function CaptionStory() {
    return (
      <YStack gap="$2">
        <AddCard label="Добавить желание" width={240} onPress={noop} />
        <Text kind="caption" tone="muted">
          Плитка 4:5 с пунктирной рамкой и «+» — как фото-плитка карточки желания.
        </Text>
      </YStack>
    );
  },
};
