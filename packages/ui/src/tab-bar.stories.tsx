import type { Meta, StoryObj } from "@storybook/react";
import { XStack } from "@tamagui/stacks";
import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { formatUnionType, propDoc } from "../../../.storybook/argTypes";
import { CalendarCheck, Heart, Home, Settings, Users } from "./icons";
import { NavItem } from "./nav-item";
import { TabBar, type TabBarProps } from "./tab-bar";

const TAB_SECTION_KEYS = ["home", "wishlist", "community", "reservations", "settings"] as const;

type TabSectionKey = (typeof TAB_SECTION_KEYS)[number];

/**
 * The bar props plus the «выбранный раздел» catalog handle. The sections are the
 * ready-made five `NavItem`s of the product, so the catalog offers one select
 * instead of a children knob. The cast on `component` is what lets the Docs
 * controls see the handle; the component itself stays unchanged.
 */
type TabBarCatalogProps = TabBarProps & { active: TabSectionKey };

/** The five sections of D-69 in the order of the product, icons only in the bar. */
const SECTIONS = [
  { key: "home", label: "Главная", icon: <Home />, href: "/" },
  { key: "wishlist", label: "Мой вишлист", icon: <Heart />, href: "/u/alena" },
  {
    key: "community",
    label: "Сообщество",
    secondary: "Сообщество, 2 запроса",
    icon: <Users />,
    badge: 2,
    href: "/community/friends",
  },
  {
    key: "reservations",
    label: "Брони",
    icon: <CalendarCheck />,
    href: "/reservations",
  },
  { key: "settings", label: "Настройки", icon: <Settings />, href: "/settings" },
] as const satisfies readonly {
  key: TabSectionKey;
  label: string;
  secondary?: string;
  icon: ReactNode;
  badge?: number;
  href: string;
}[];

/**
 * The bottom bar of compact and medium (`DESIGN.md` → `components.tab-bar`, D-69):
 * five sections of the product, **icons only**, the current one filled `muted` and
 * its glyph `primary`. The browser gets a `<nav aria-label="Разделы">` of links;
 * the phone announces each item as a tab. The caption of a tab stays for the
 * screen reader only.
 *
 * The sandbox turns the selected section in the panel; the five `NavItem`s are the
 * ready-made set of the product, each a real link.
 */
const meta = {
  title: "UI/TabBar",
  component: TabBar as ComponentType<TabBarCatalogProps>,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: `
The bottom bar of compact and medium (\`DESIGN.md\` → \`components.tab-bar\`): a \`surface\` strip with a 1 px top \`border\` and the height of \`spacing.tab-bar\`.

What is not a prop:

- The bar takes the five \`NavItem\`s of D-69 in the product order. The sandbox builds them itself and offers «выбранный раздел» instead of a children knob.
- Tabs are **icons only** (D-69): the visible caption is gone, the name stays as the item's \`aria-label\` («Сообщество, 2 запроса» with the badge). The badge count is part of that name, never a colour-only cue.
- The current section is a \`muted\` fill with the \`primary\` glyph; the old 3 px bottom strip is gone.
- Every item is a real \`<a href>\` on the web, so «открыть в новой вкладке» and the context menu work without the router; a press navigates rather than changes a local tab.
- The bar itself is a \`<nav aria-label>\` landmark, not a \`tablist\`: the sections are URL transitions (\`EXPERIENCE.md\` → Доступность → Навигация).
- On the phone the bar keeps the home indicator with its own bottom inset and announces each item as a tab.
        `.trim(),
      },
    },
  },
  argTypes: {
    label: propDoc({
      description: "The accessible name of the navigation landmark: «Разделы».",
      type: "string",
      required: true,
      control: "text",
    }),
    children: propDoc({
      description:
        "The five `NavItem`s in the order of D-69. The sandbox passes its own set; the showcases below may pass another one.",
      type: "ReactNode",
      control: false,
    }),
    testID: propDoc({
      description: "A stable handle for tests; reaches the web DOM as `data-testid`.",
      type: "string",
      control: "text",
    }),
    active: {
      name: "выбранный раздел",
      description:
        "Ручка каталога: какому пункту готового набора поставить `selected`. Меняется вместе с панелью, как у Switch.",
      control: "select",
      options: TAB_SECTION_KEYS,
      table: {
        category: "Ручки каталога",
        type: { summary: formatUnionType(TAB_SECTION_KEYS) },
        defaultValue: { summary: "home" },
      },
    },
  },
  args: {
    label: "Разделы",
    testID: "tab-bar",
    active: "home",
  },
} satisfies Meta<TabBarCatalogProps>;

export default meta;

type Story = StoryObj<typeof meta>;

function TabBarPreview({ active, children, ...barArgs }: TabBarCatalogProps) {
  const [selected, setSelected] = useState(active);

  useEffect(
    function syncActiveFromControls() {
      setSelected(active);
    },
    [active],
  );

  return (
    <TabBar {...barArgs}>
      {children ??
        SECTIONS.map(function section(item) {
          return (
            <NavItem
              key={item.key}
              label={item.label}
              secondary={"secondary" in item ? item.secondary : undefined}
              icon={item.icon}
              badge={"badge" in item ? item.badge : undefined}
              selected={item.key === selected}
              href={item.href}
              testID={`tab-${item.key}`}
            />
          );
        })}
    </TabBar>
  );
}

TabBarPreview.displayName = "TabBarPreview";

/**
 * The sandbox: turn «выбранный раздел» and the caption. The five items are the
 * product set with real links, so a press would navigate, not repaint the bar;
 * the selection follows the panel instead.
 */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    return (
      <XStack width={360} maxWidth="100%">
        <TabBarPreview {...args} />
      </XStack>
    );
  },
};

/** The five sections at 360 px, with the incoming-request badge on «Сообщество». */
export const Sections: Story = {
  render: function SectionsStory(args) {
    return (
      <TabBarPreview {...args} testID="tab-bar">
        <NavItem label="Главная" icon={<Home />} selected href="/" testID="tab-home" />
        <NavItem label="Мой вишлист" icon={<Heart />} selected={false} href="/u/alena" testID="tab-wishlist" />
        <NavItem
          label="Сообщество"
          secondary="Сообщество, 2 запроса"
          icon={<Users />}
          badge={2}
          selected={false}
          href="/community/friends"
          testID="tab-community"
        />
        <NavItem
          label="Брони"
          icon={<CalendarCheck />}
          selected={false}
          href="/reservations"
          testID="tab-reservations"
        />
        <NavItem label="Настройки" icon={<Settings />} selected={false} href="/settings" testID="tab-settings" />
      </TabBarPreview>
    );
  },
  globals: { viewport: { value: "w360" } },
};

/** The same bar at the medium width: a tablet in portrait keeps the bottom tabs. */
export const Medium: Story = {
  tags: ["!dev"],
  render: function MediumStory(args) {
    return (
      <TabBarPreview {...args}>
        <NavItem label="Главная" icon={<Home />} selected href="/" />
        <NavItem label="Мой вишлист" icon={<Heart />} selected={false} href="/u/alena" />
        <NavItem label="Сообщество" icon={<Users />} selected={false} href="/community/friends" />
        <NavItem label="Брони" icon={<CalendarCheck />} selected={false} href="/reservations" />
        <NavItem label="Настройки" icon={<Settings />} selected={false} href="/settings" />
      </TabBarPreview>
    );
  },
  globals: { viewport: { value: "w768" } },
};
