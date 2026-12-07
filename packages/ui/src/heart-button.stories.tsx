import type { Meta, StoryObj } from "@storybook/react";
import { View } from "@tamagui/core";
import { YStack } from "@tamagui/stacks";
import type { ComponentType } from "react";
import { propDoc } from "../../../.storybook/argTypes";
import { HeartButton, type HeartButtonProps } from "./heart-button";
import { Photo } from "./photo";
import { Text } from "./text";

/**
 * A local photo stand-in for the 4:5 plate: the catalog builds offline, so no
 * network image is used.
 */
const PHOTO =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7C8CFF"/><stop offset="1" stop-color="#B4A7E0"/></linearGradient></defs><rect width="320" height="400" fill="url(#g)"/><circle cx="160" cy="150" r="64" fill="#FFFEFB" opacity=".78"/><path d="M0 330h320v70H0z" fill="#2B3A7A" opacity=".35"/></svg>',
  );

/** A dark photo: the plate and the focus ring have to read on it too. */
const DARK_PHOTO =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="400"><defs><linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1C1A2E"/><stop offset="1" stop-color="#3B3760"/></linearGradient></defs><rect width="320" height="400" fill="url(#d)"/><circle cx="160" cy="150" r="64" fill="#7C8CFF" opacity=".45"/></svg>',
  );

/** The catalog copy is a fixture, not a product string (`packages/ui` has no translations). */
function noop() {}

/** A 4:5 photo plate the button is positioned over, as a card does it. */
function HeartOverPhoto({ src, label }: { src: string; label: string }) {
  return (
    <YStack width={240} maxWidth="100%" gap="$2">
      <View width="100%" aspectRatio={4 / 5} borderRadius="$lg" overflow="hidden" position="relative">
        <Photo url={src} />
        <View position="absolute" top="$2" right="$2">
          <HeartButton label={label} onPress={noop} testID="heart" />
        </View>
      </View>
      <Text kind="caption" tone="muted">
        Подложка и кольцо фокуса поверх фото: наведите и нажмите Tab.
      </Text>
    </YStack>
  );
}

HeartOverPhoto.displayName = "HeartOverPhoto";

/**
 * The round heart of v8 (`DESIGN.md` → HeartButton, D-75): a 44 × 44 control a photo
 * card puts over its own picture. The `Heart` glyph draws at `icon-inline` over a
 * translucent `surface` plate with the card shadow; hover makes the plate opaque,
 * press dims the target to 90 %, and the focus ring sits outside the plate, so
 * keyboard focus stays visible over a photo.
 *
 * The whole 44 px target answers the pointer, not only the drawn disc. The filled
 * heart is not a state: a wish has no «saved» mark to keep (D-75).
 */
const meta = {
  title: "UI/HeartButton",
  component: HeartButton as ComponentType<HeartButtonProps>,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: `
The round heart of v8: a 44 × 44 control over a photo. The component itself is not pinned to a corner — the card positions it (usually the top-right of the 4:5 plate).

What is not a prop:

- \`label\` is the accessible name, already translated — e.g. «Добавить в мой вишлист». The heart is only the picture.
- The plate is a translucent \`surface\` disc with the card shadow; hover makes it opaque, press dims the whole target to 90 %.
- Focus is a real state: press Tab on the button and the \`$ring\` ring appears outside the plate, over the photo.
- \`href\` makes the control a real \`<a href>\` on the web (new tab, context menu); the phone uses \`onPress\` with the router.
- On the web \`onPress\` receives the click event: the screen passes \`pressLink(href)\` (\`apps/mobile/src/navigation/link-press.ts\`) so a plain click goes through the router and the SPA is not reloaded, while Ctrl/Cmd/middle click stays with the browser:

\`\`\`tsx
<HeartButton
  label={t("addToWishlist")}
  href="/gifts/new?from=collection-item:42&collectionId=7"
  onPress={pressLink("/gifts/new?from=collection-item:42&collectionId=7")}
/>
\`\`\`
        `.trim(),
      },
    },
  },
  argTypes: {
    label: propDoc({
      description:
        "The accessible name, already translated, e.g. «Добавить в мой вишлист». The icon adds no words of its own.",
      type: "string",
      required: true,
      control: "text",
    }),
    onPress: propDoc({
      description:
        "Opens the prefilled wish form. The sandbox always stands a `noop` in, so hover, press and focus can be watched live. On the web it receives the click event: the screen passes `pressLink(href)` (`apps/mobile/src/navigation/link-press.ts`), so a plain left click goes through the router without reloading the SPA.",
      type: "(event?: unknown) => void",
      control: false,
    }),
    href: propDoc({
      description:
        "A navigation target: on the web the button becomes a real `<a href>`. On a phone the caller hands navigation to the router through `onPress`.",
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
    label: "Добавить в мой вишлист",
    testID: "heart",
  },
} satisfies Meta<HeartButtonProps>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * The sandbox: edit the name and flip `href`. The button is pressable and focusable
 * here, so hover, press and the keyboard ring are live.
 */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    return <HeartButton {...args} onPress={noop} />;
  },
};

/** The usual place: the top-right corner of a 4:5 photo. */
export const OnPhoto: Story = {
  render: function HeartOverPhotoStoryRender() {
    return <HeartOverPhoto src={PHOTO} label="Добавить в мой вишлист" />;
  },
};

/** A long Russian label is only the accessible name: the button stays 44 × 44. */
export const LongLabelNarrow: Story = {
  tags: ["!dev"],
  args: {
    label: "Добавить в мой вишлист желание на день рождения бабушки",
    onPress: noop,
  },
  render: function LongLabelNarrowStory(args) {
    return <HeartButton {...args} />;
  },
  globals: { viewport: { value: "w360" } },
};

/** A dark photo: the surface plate and the focus ring stay visible. */
export const OnDarkPhoto: Story = {
  tags: ["!dev"],
  render: function OnDarkPhotoStory() {
    return <HeartOverPhoto src={DARK_PHOTO} label="Добавить в мой вишлист" />;
  },
  globals: { viewport: { value: "w360" } },
  parameters: { docs: { story: { inline: false, iframeHeight: "860px" } } },
};

/** With `href` the control is a real link: no `onPress` is needed on the web. */
export const Link: Story = {
  tags: ["!dev"],
  args: {
    href: "/gifts/new?from=collection-item:1&collectionId=7",
  },
  render: function LinkStory(args) {
    return <HeartButton {...args} />;
  },
};
