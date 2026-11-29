import type { Meta, StoryObj } from "@storybook/react";
import type { ComponentType } from "react";
import { YStack } from "@tamagui/stacks";
import { propDoc } from "../../../.storybook/argTypes";
import { NavTabs, type NavTabItem, type NavTabsProps } from "./nav-tabs";
import { Text } from "./text";

/** The catalog copy is a fixture, not a product string (`packages/ui` has no translations). */
function noop() {}

/** The five sections of `/community`, in the product order. */
const communityTabs: NavTabItem[] = [
  { key: "friends", label: "Друзья", count: 3, href: "/community/friends" },
  { key: "following", label: "Я подписан", count: 1, href: "/community/following" },
  { key: "followers", label: "Мои подписчики", count: 2, href: "/community/followers" },
  { key: "requests", label: "Запросы", count: 4, href: "/community/requests" },
  { key: "search", label: "Поиск", href: "/community/search" },
];

/**
 * The catalog needs a short handle for the active section: the item list is a
 * ready-made set, so only the current key is a knob.
 */
type NavTabsCatalogProps = Omit<NavTabsProps, "items"> & {
  items?: NavTabItem[];
  activeKey: string;
};

/**
 * `DESIGN.md` → NavTabs: the row of section links above a page. Every item is a
 * real `<a href>`; the current one is a `$muted` fill at weight 600 with
 * `aria-current="page"` — never a bottom bar. The count `(N)` sits right of the
 * label in the same row.
 */
const meta = {
  title: "UI/NavTabs",
  component: NavTabs as unknown as ComponentType<NavTabsCatalogProps>,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: `
The row of section links above a page (\`DESIGN.md\` → NavTabs / Мелкие элементы): «Друзья (3) · Я подписан (1) · Мои подписчики (2) · Запросы (4) · Поиск».

What is not a prop:

- Every item is its own address: the web draws a real \`<a href>\` and marks the current one with \`aria-current="page"\`. A phone has no anchor, so the screen navigates through \`onSelect\`.
- A plain click on the web would reload the SPA: the screen passes \`pressLink\` (\`apps/mobile/src/navigation/link-press.ts\`), and it gets the click event as the second argument of \`onSelect\`:

\`\`\`tsx
<NavTabs
  label="Разделы сообщества"
  items={items}
  activeKey="friends"
  onSelect={(item, event) => pressLink(item.href)(event)}
/>
\`\`\`

  A plain left click goes through the router; Ctrl/Cmd/Shift/Alt and middle click stay with the browser.
- The current section is a \`$muted\` fill and weight 600 — never a bottom bar or an underline. Hover and focus are real states: hover the item, press Tab.
- The count is \`(N)\`, right of the label in the same row, never under it; a screen reader reads it with the link name («Друзья (3)»).
- The list wraps as a whole on a narrow screen; nothing is clipped and no item breaks into two lines.
- This is navigation between pages, not a \`tablist\` inside one page: for switches inside one form use \`SegmentTabs\`.
        `.trim(),
      },
    },
  },
  argTypes: {
    label: propDoc({
      description: "The accessible name of the whole group, e.g. «Разделы сообщества».",
      type: "string",
      required: true,
      control: "text",
    }),
    items: propDoc({
      description:
        "The section links in the product order: key, visible label, address and an optional count. The sandbox keeps the ready-made `/community` set.",
      type: "NavTabItem[]",
      required: true,
      control: false,
    }),
    activeKey: propDoc({
      description:
        "The key of the current section: it gets `aria-current=\"page\"`, the `$muted` fill and weight 600.",
      type: "string",
      required: true,
      control: "select",
      options: communityTabs.map((item) => item.key),
    }),
    onSelect: propDoc({
      description:
        "A press on the phone; the screen hands navigation to its router. On the web the second argument is the click event, so the screen passes `pressLink(item.href)` (`apps/mobile/src/navigation/link-press.ts`) and a plain left click goes through the router without reloading the SPA; Ctrl/Cmd/middle click stays with the browser.",
      type: "(item: NavTabItem, event?: unknown) => void",
      control: false,
    }),
    testID: propDoc({
      description: "A stable handle for tests; reaches the web DOM as `data-testid`.",
      type: "string",
      control: "text",
    }),
  },
  args: {
    label: "Разделы сообщества",
    activeKey: "friends",
    testID: "nav-tabs",
    onSelect: noop,
  },
} satisfies Meta<NavTabsCatalogProps>;

export default meta;

type Story = StoryObj<typeof meta>;

function NavTabsPreview({ items, ...rest }: NavTabsCatalogProps) {
  return (
    <YStack width={640} maxWidth="100%" gap="$2">
      <NavTabs {...rest} items={items ?? communityTabs} />
    </YStack>
  );
}

NavTabsPreview.displayName = "NavTabsPreview";

/**
 * The sandbox: turn the current section in the panel — the fill and
 * `aria-current` move, the address of each item stays its own. Hover an item and
 * press Tab to see the real states.
 */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    return <NavTabsPreview {...args} />;
  },
};

/** «Запросы» current: the counts of all five sections stay right of their labels. */
export const RequestsCurrent: Story = {
  args: { activeKey: "requests" },
  render: function RequestsCurrentStory(args) {
    return <NavTabsPreview {...args} />;
  },
};

/** The five links at 360 px: the row wraps as a whole, nothing is clipped. */
export const Narrow: Story = {
  tags: ["!dev"],
  args: { activeKey: "friends" },
  render: function NarrowStory(args) {
    return <NavTabsPreview {...args} />;
  },
  globals: { viewport: { value: "w360" } },
};

/** Long Cyrillic labels at 360 px: each item stays one line, the group wraps. */
export const LongLabelsNarrow: Story = {
  tags: ["!dev"],
  args: {
    activeKey: "followers",
    items: [
      { key: "friends", label: "Друзья", count: 12, href: "/community/friends" },
      { key: "following", label: "Я подписан", count: 120, href: "/community/following" },
      { key: "followers", label: "Мои подписчики", count: 1, href: "/community/followers" },
      { key: "requests", label: "Запросы", count: 4, href: "/community/requests" },
      { key: "search", label: "Поиск", href: "/community/search" },
    ],
  },
  render: function LongLabelsNarrowStory(args) {
    return <NavTabsPreview {...args} />;
  },
  globals: { viewport: { value: "w360" } },
};

/** A section without a count («Поиск») shows only its label. */
export const WithoutCounts: Story = {
  tags: ["!dev"],
  args: {
    activeKey: "search",
    items: communityTabs.map(function withoutCount(item) {
      return { key: item.key, label: item.label, href: item.href };
    }),
  },
  render: function WithoutCountsStory(args) {
    return <NavTabsPreview {...args} />;
  },
};

/** The row above real page content: the section links, then the page body. */
export const AboveContent: Story = {
  tags: ["!dev"],
  args: { activeKey: "requests" },
  render: function AboveContentStory(args) {
    return (
      <YStack width={640} maxWidth="100%" gap="$4">
        <NavTabsPreview {...args} />
        <Text kind="body" tone="muted">
          Содержимое страницы «Запросы»: строки людей и действия в ⋮.
        </Text>
      </YStack>
    );
  },
};
