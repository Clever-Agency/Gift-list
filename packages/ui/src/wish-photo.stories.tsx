import type { Meta, StoryObj } from "@storybook/react";
import { YStack } from "@tamagui/stacks";
import type { ComponentType } from "react";
import { propDoc } from "../../../.storybook/argTypes";
import { Text } from "./text";
import { WishPhoto, type WishPhotoProps } from "./wish-photo";

/** A local picture of the plate: the catalog builds offline, so no network image is used. */
const PHOTO =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E8DFD2"/><stop offset="1" stop-color="#B9C6D6"/></linearGradient></defs><rect width="800" height="600" fill="url(#g)"/><circle cx="400" cy="250" r="120" fill="#FFFEFB" opacity=".72"/><path d="M0 470h800v130H0z" fill="#6D7C8F" opacity=".28"/></svg>',
  );

/**
 * `WishPhoto` is the picture at the top of the wish page (`DESIGN.md` → «Фото на
 * странице желания», D-76): the plate of `WishCard` widened — 4:5 on a phone and 16:9
 * from the `medium` breakpoint. There is no photo in the wish contract yet, so the
 * stand-in of v8 — a calm tinted panel with the moon — fills the plate; the tags and
 * the title of the wish stand under it, on the page, never on the picture. A reserved
 * wish wears the `PhotoOverlay` lock, the same size as the moon.
 *
 * What is not a prop:
 *
 * - The plate clips its content with the card radius and carries the card shadow, and it
 *   is the positioning box of the lock — the scrim stops exactly at the picture.
 * - The placeholder tint is seeded by the title, so the same wish always looks the same
 *   and a list of pages never flashes one colour.
 * - `reserved` is a viewers' state: the owner never learns that a wish is booked (D-49).
 * - The tags under the plate are not part of this component: the page draws all of them
 *   with `TagChipList`, while the card collapses the row into «+N».
 */
const meta = {
  title: "UI/WishPhoto",
  component: WishPhoto as ComponentType<WishPhotoProps>,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: `
The picture at the top of the wish page: a 4:5 plate on a phone and 16:9 from \`medium\`, the card radius and shadow, and the photo placeholder of v8 while a wish has no picture (D-76).

- \`title\` seeds the placeholder tint and is the only text the plate ever sees — the wish title stands under it, never on the picture.
- \`url\` draws a real picture with \`object-fit: cover\`; the placeholder leaves.
- \`reserved\` puts the \`PhotoOverlay\` lock over the plate; \`reservedLabel\` is the word for the screen reader («Забронировано»). The owner never gets this state (D-49).
- The tags of the wish are not here: the page shows all of them under the picture, the card collapses them into two places.
        `.trim(),
      },
    },
  },
  argTypes: {
    title: propDoc({
      description:
        "The wish title: seeds the placeholder tint. The real title is drawn under the plate by the page.",
      type: "string",
      required: true,
      control: "text",
    }),
    url: propDoc({
      description:
        "A real photo, when the wish has one; without it the calm placeholder of v8 fills the plate.",
      type: "string | null",
      control: "text",
    }),
    reserved: propDoc({
      description:
        "Viewers only: the wish is reserved — the 40 % scrim and the lock (D-77). The owner never gets it (D-49).",
      type: "boolean",
      defaultValue: "false",
    }),
    reservedLabel: propDoc({
      description:
        "The translated status word for the screen reader, e.g. «Забронировано». Without it the overlay is decorative.",
      type: "string",
      control: "text",
    }),
    testID: propDoc({
      description: "A stable handle for tests; reaches the web DOM as `data-testid`.",
      type: "string",
      control: "text",
    }),
  },
  args: {
    title: "Плед из шерсти мериноса",
    reserved: false,
    testID: "wish-photo",
  },
} satisfies Meta<WishPhotoProps>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The plate with the text the wish page draws under it — a fixture, not a product string. */
function Frame(args: WishPhotoProps) {
  return (
    <YStack gap="$2" width="100%" maxWidth={640}>
      <WishPhoto {...args} />
      <Text kind="body-strong">{args.title}</Text>
      <Text kind="body-sm" tone="muted">
        На странице под фото: все теги, название, описание, цена и ссылка.
      </Text>
    </YStack>
  );
}

/** The sandbox: type a title, switch on a picture or the lock of a booked wish. */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    return <Frame {...args} />;
  },
};

/** No photo yet: the stand-in of v8, tinted by the title. */
export const Placeholder: Story = {
  args: { title: "Наушники" },
  render: function PlaceholderStory(args) {
    return <Frame {...args} />;
  },
};

/** A reserved wish of somebody else: the lock over the picture, and the word for the reader. */
export const Reserved: Story = {
  args: { reserved: true, reservedLabel: "Забронировано", title: "Плед из шерсти мериноса" },
  render: function ReservedStory(args) {
    return <Frame {...args} />;
  },
};

/** With a picture: the placeholder leaves, the plate keeps its radius and shadow. */
export const WithPhoto: Story = {
  tags: ["!dev"],
  args: { url: PHOTO, title: "Плед из шерсти мериноса" },
  render: function WithPhotoStory(args) {
    return <Frame {...args} />;
  },
};

/** 360 px: the plate is 4:5 portraited; the lock keeps its 28 px. */
export const Narrow: Story = {
  tags: ["!dev"],
  args: { reserved: true, reservedLabel: "Забронировано", title: "Плед из шерсти мериноса" },
  globals: { viewport: { value: "w360" } },
  render: function NarrowStory(args) {
    return <Frame {...args} />;
  },
};
