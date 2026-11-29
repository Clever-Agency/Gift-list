import type { Meta, StoryObj } from "@storybook/react";
import { YStack } from "@tamagui/stacks";
import { useState, type PropsWithChildren } from "react";
import { propDoc } from "../../../../.storybook/argTypes";
import { Button } from "../button";
import { Heading, Text } from "../text";
import { TextField } from "../text-field";
import { StarfieldBackground } from "./starfield-background";

/**
 * The decorative night sky of v8 (`DESIGN.md` → Звёздный фон, D-87, CLE-158):
 * three depth layers of stars drifting up behind the content, with a slow
 * twinkle. Light theme — blue stars on paper; dark — white and beige stars on
 * `#070913`. The web half is pure CSS (`@keyframes` on `transform` and
 * `opacity`, no work on the main thread), the phone half is Reanimated on the
 * UI thread, and both animations pause when the app goes to the background.
 *
 * What is not a prop:
 *
 * - The layer is `position: fixed; inset: 0` behind the content, `pointer-events: none` and `aria-hidden`: the caller keeps its content above it (a positioned layer with a higher `z-index`). In the product that caller is the page frame `Screen` (`packages/ui/src/layout.tsx`, П10.4): it mounts the field once per page and keeps the content in a `position: relative; z-index: 1` layer. The stories below show that frame. On a phone the layer is `position: absolute; inset: 0`, hidden from the screen reader, and the content above it is the caller's.
 * - With less motion (`prefers-reduced-motion: reduce` on the web, the system setting on a phone) the field is a still picture; a hidden tab pauses the animations through `visibilitychange`, a backgrounded app through `AppState`. The `reduceMotion` prop is the story/test switch for the same still picture — Storybook cannot set an OS setting, so the «Уменьшить движение» story passes it.
 * - The backdrop is the `$background-space` token: the paper in the light theme, the night `#070913` in the dark one. The stars are `$star` and `$star-warm`, the halo of the big ones is `$star-glow`.
 * - The theme is the catalog toolbar, not a story prop: switch «Светлая / Тёмная» in the toolbar to compare the two skies.
 */
function Stage({ children }: PropsWithChildren) {
  return (
    <YStack
      flex={1}
      minHeight={0}
      width="100%"
      position="relative"
      zIndex={1}
      padding="$5"
      gap="$4"
      alignItems="center"
      justifyContent="center"
    >
      {children}
    </YStack>
  );
}

Stage.displayName = "Stage";

/** A surface card the sky is read through: fields stay readable over the stars. */
function DemoPanel({ title, children }: PropsWithChildren<{ title: string }>) {
  return (
    <YStack
      width={360}
      maxWidth="100%"
      gap="$3"
      padding="$5"
      backgroundColor="$surface"
      borderWidth={1}
      borderColor="$border"
      borderRadius="$lg"
      boxShadow="$shadow-card"
    >
      <Heading level={2} kind="display-sm">
        {title}
      </Heading>
      <Text kind="body-sm" tone="muted">
        Текст и поля остаются первыми: фон сдержанный, клики и фокус проходят сквозь него.
      </Text>
      {children}
    </YStack>
  );
}

DemoPanel.displayName = "DemoPanel";

function noop() {}

/** A form over the `subtle` field: the reading surface is `surface`, not the sky. */
function FormOverSky() {
  const [title, setTitle] = useState("Плед с луной");
  const [note, setNote] = useState("");

  return (
    <DemoPanel title="Новое желание">
      <TextField label="Название" value={title} onChangeText={setTitle} required />
      <TextField label="Заметка" value={note} onChangeText={setNote} hint="Видно только вам" />
      <Button label="Сохранить" onPress={noop} />
    </DemoPanel>
  );
}

FormOverSky.displayName = "FormOverSky";

/**
 * The sandbox: the whole window is the sky, a small card sits above it. Change
 * the density, the seed and the intensity in the panel; the field is
 * deterministic, so the same seed always draws the same stars.
 */
const meta = {
  title: "UI/StarfieldBackground",
  component: StarfieldBackground,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    // The layer is fixed to the whole window, so it fills the story frame.
    screenFrame: true,
    docs: {
      description: {
        component: `
The decorative field behind the content of every screen: three depth layers of 1–3 px stars drifting up and twinkling. Light theme — blue stars on paper; dark — white and beige stars on the night sky.

What is not a prop:

- The component is \`position: fixed; inset: 0\` behind the content, \`pointer-events: none\` and \`aria-hidden\`: the caller keeps its content above it (a positioned layer with a higher \`z-index\`). Every story below shows that frame with a card or a form over the sky.
- On the web the drift is one \`@keyframes\` animation of \`transform: translateY(-720px)\` and the twinkle is \`opacity\` on sub-groups: no \`requestAnimationFrame\`, no intervals, no layout measurement. The tile repeats vertically, so the loop is seamless at any window height.
- On a phone the same layers are \`Animated.View\`s of Reanimated on the UI thread: \`withRepeat(withTiming(…))\` drifts a layer by one tile and an \`opacity\` animation breathes three sub-groups. The window is read once for the number of tile copies, never per frame.
- \`prefers-reduced-motion: reduce\` (the system «уменьшить движение» on a phone) gives a still picture; a hidden tab pauses the animations through \`visibilitychange\`, a backgrounded app through \`AppState\`. The \`reduceMotion\` prop is only the story/test switch for the same still picture — Storybook cannot emulate the OS setting.
- The theme comes from the catalog toolbar: switch «Светлая / Тёмная» to compare the two skies. The backdrop and the star colours are theme tokens.
        `.trim(),
      },
      // A fixed layer would paint over the docs page: every showcase runs in its
      // own iframe tall enough for the window frame.
      story: { inline: false, iframeHeight: "520px" },
    },
  },
  argTypes: {
    density: propDoc({
      description: "Density of the field: `sparse` 40 stars, `normal` 80, `dense` 120.",
      type: '"sparse" | "normal" | "dense"',
      options: ["sparse", "normal", "dense"],
      defaultValue: "normal",
    }),
    seed: propDoc({
      description:
        "The seed of the picture. The same seed draws the same stars on the server, in the browser and on a phone; change it to get another field.",
      type: "number",
      defaultValue: "20261129",
      control: "number",
    }),
    intensity: propDoc({
      description: "`subtle` dims the field for form screens; `full` is the regular sky.",
      type: '"full" | "subtle"',
      options: ["full", "subtle"],
      defaultValue: "full",
    }),
    reduceMotion: propDoc({
      description:
        "Forces the still picture. On the web real users get it from `prefers-reduced-motion: reduce`, on a phone from the system setting; the prop exists only for the story and tests.",
      type: "boolean",
      defaultValue: "false",
    }),
    testID: propDoc({
      description: "A stable handle for tests; reaches the web DOM as `data-testid`.",
      type: "string",
      defaultValue: "starfield-background",
      control: "text",
    }),
  },
  args: {
    density: "normal",
    seed: 20261129,
    intensity: "full",
    reduceMotion: false,
    testID: "starfield-background",
  },
} satisfies Meta<typeof StarfieldBackground>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The sandbox: edit `density`, `seed` and `intensity` and watch the field change. */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    return (
      <>
        <StarfieldBackground {...args} />
        <Stage>
          <DemoPanel title="Праздник под звёздами">
            <Text kind="body">Медленное движение и мерцание не мешают читать и нажимать.</Text>
          </DemoPanel>
        </Stage>
      </>
    );
  },
};

/** The light theme: blue stars on paper, the regular `full` intensity. */
export const Daylight: Story = {
  globals: { theme: "light" },
  render: function DaylightStory(args) {
    return (
      <>
        <StarfieldBackground {...args} />
        <Stage>
          <DemoPanel title="Светлая тема">
            <Text kind="body">Звёзды $star и $star-warm на бумаге $background-space.</Text>
          </DemoPanel>
        </Stage>
      </>
    );
  },
};

/** The dark theme: white and beige stars on the night sky `#070913`. */
export const NightSky: Story = {
  globals: { theme: "dark" },
  render: function NightSkyStory(args) {
    return (
      <>
        <StarfieldBackground {...args} />
        <Stage>
          <DemoPanel title="Тёмная тема">
            <Text kind="body">Белые и бежевые звёзды на ночном небе — глубина, а не шум.</Text>
          </DemoPanel>
        </Stage>
      </>
    );
  },
};

/** `reduceMotion`: the same field without drift and twinkle — a still picture. */
export const ReducedMotion: Story = {
  args: { reduceMotion: true },
  render: function ReducedMotionStory(args) {
    return (
      <>
        <StarfieldBackground {...args} />
        <Stage>
          <DemoPanel title="Уменьшить движение">
            <Text kind="body">
              Статичная картинка: те же звёзды, без дрейфа и мерцания. У настоящего пользователя это включает
              «уменьшить движение» в системе.
            </Text>
          </DemoPanel>
        </Stage>
      </>
    );
  },
};

/** A form screen: `intensity="subtle"`, so fields and text stay first. */
export const UnderForm: Story = {
  args: { intensity: "subtle" },
  render: function UnderFormStory(args) {
    return (
      <>
        <StarfieldBackground {...args} />
        <Stage>
          <FormOverSky />
        </Stage>
      </>
    );
  },
};

/** At 360 px the field keeps its picture: the tile repeats, nothing is measured in JS. */
export const Narrow: Story = {
  tags: ["!dev"],
  args: { density: "sparse" },
  globals: { viewport: { value: "w360" } },
  parameters: { docs: { story: { inline: false, iframeHeight: "860px" } } },
  render: function NarrowStory(args) {
    return (
      <>
        <StarfieldBackground {...args} />
        <Stage>
          <DemoPanel title="Телефон 360">
            <Text kind="body">sparse — 40 звёзд: на узком экране поле разрежено.</Text>
          </DemoPanel>
        </Stage>
      </>
    );
  },
};
