import type { Meta, StoryObj } from "@storybook/react";
import { View } from "@tamagui/core";
import { YStack } from "@tamagui/stacks";
import type { ComponentType } from "react";
import { propDoc } from "../../../.storybook/argTypes";
import { CircleAlert } from "./icons";
import { Photo } from "./photo";
import { PhotoOverlay, type PhotoOverlayProps } from "./photo-overlay";
import { Text } from "./text";

/** A local photo of the 4:5 plate: the catalog builds offline, so no network image is used. */
const PHOTO =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7C8CFF"/><stop offset="1" stop-color="#B4A7E0"/></linearGradient></defs><rect width="320" height="400" fill="url(#g)"/><circle cx="160" cy="150" r="64" fill="#FFFEFB" opacity=".78"/><path d="M0 330h320v70H0z" fill="#2B3A7A" opacity=".35"/></svg>',
  );

/** A 4:5 photo plate with the overlay over it, as `WishCard` draws it. */
function OverPhoto({ label, icon }: Pick<PhotoOverlayProps, "label" | "icon">) {
  return (
    <YStack width={240} maxWidth="100%" gap="$2">
      <View width="100%" aspectRatio={4 / 5} borderRadius="$lg" overflow="hidden" position="relative">
        <Photo url={PHOTO} />
        <PhotoOverlay label={label} icon={icon} testID="overlay" />
      </View>
      <Text kind="caption" tone="muted">
        {label ?? "Без подписи: слой декоративный и скрыт от диктора."}
      </Text>
    </YStack>
  );
}

OverPhoto.displayName = "OverPhoto";

/**
 * The «Забронирован» mark of v8 (`DESIGN.md` → PhotoOverlay, D-77): a 40 % dark scrim
 * over the whole photo and one glyph in the middle — a lock by default, the size of
 * the moon placeholder, so both marks weigh the same.
 *
 * What is not a prop:
 *
 * - The parent positions it: the layer fills the box it is put in (`absolute`, all sides 0) and lets presses through, so the card under it still opens.
 * - `label` is the translated status word for the screen reader — «Забронировано». Without it the layer is decoration: `aria-hidden`, no role, no name.
 * - `icon` swaps the glyph; the default is `Lock` at `PHOTO_MARK_SIZE` (28 px), drawn in `switch-thumb` — the one token that stays light on the dark scrim in both themes.
 */
const meta = {
  title: "UI/PhotoOverlay",
  component: PhotoOverlay as ComponentType<PhotoOverlayProps>,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: `
The status mark over a photo: a 40 % dark scrim and one glyph in the middle. It replaces the text pill of the status on the photo (D-77).

What is not a prop:

- The parent positions the layer: it fills the photo box and never takes a press, so the card under it stays pressable.
- The default glyph is \`Lock\` at \`PHOTO_MARK_SIZE\` (28 px) — the same size as the moon of the photo placeholder.
- \`label\` is the translated word for the screen reader; without it the layer is \`aria-hidden\` and decorative.
        `.trim(),
      },
    },
  },
  argTypes: {
    label: propDoc({
      description:
        "The translated status word for the screen reader, e.g. «Забронировано». Without it the layer is decorative (`aria-hidden`, no role).",
      type: "string",
      control: "text",
      defaultValue: "Забронировано",
    }),
    icon: propDoc({
      description: "The glyph in the middle; the lock of v8 by default.",
      type: "ReactNode",
      control: false,
    }),
    testID: propDoc({
      description: "A stable handle for tests; reaches the web DOM as `data-testid`.",
      type: "string",
      control: "text",
    }),
  },
  args: {
    label: "Забронировано",
    testID: "overlay",
  },
} satisfies Meta<PhotoOverlayProps>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * The sandbox: edit the word for the screen reader or clear it, and the layer becomes
 * decorative. The mark itself never changes on hover — it is not a control.
 */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    return <OverPhoto label={args.label} icon={args.icon} />;
  },
};

/** «Забронирован» on a wish card: the scrim is fully transparent to presses. */
export const OnPhoto: Story = {
  render: function OnPhotoStory() {
    return <OverPhoto label="Забронировано" />;
  },
};

/** Without a label the mark is decoration for sighted users only. */
export const Decorative: Story = {
  tags: ["!dev"],
  render: function DecorativeStory() {
    return <OverPhoto />;
  },
};

/** Another glyph: the overlay is not tied to the lock. */
export const CustomIcon: Story = {
  tags: ["!dev"],
  render: function CustomIconStory() {
    return <OverPhoto label="Получено" icon={<CircleAlert size={28} />} />;
  },
};

/** At 360 px the mark keeps its 28 px: the photo does not shrink the glyph. */
export const Narrow: Story = {
  tags: ["!dev"],
  render: function NarrowStory() {
    return <OverPhoto label="Забронировано" />;
  },
  globals: { viewport: { value: "w360" } },
};
