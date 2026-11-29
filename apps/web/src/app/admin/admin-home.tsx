"use client";

import { createTranslator } from "next-intl";
import { DEFAULT_LOCALE } from "@gift-list/contracts";
import { getWebMessages } from "@gift-list/contracts/web-messages";
import { Column, Heading, Heart, Star, Text, YStack } from "@gift-list/ui";
import type { ReactNode } from "react";
import styles from "./admin.module.css";

const messages = getWebMessages(DEFAULT_LOCALE);
const t = createTranslator({ locale: DEFAULT_LOCALE, messages, namespace: "web.admin.home" });

export type AdminSection = {
  /** The address of the section; the tile is a real link to it. */
  href: string;
  /** The heading of the tile: the same word the side menu uses. */
  label: string;
  /** One line explaining what the section is for. */
  hint: string;
  /** The section glyph, 24 px on the tile's plate. */
  icon: ReactNode;
};

/**
 * Story 10.3 / `DESIGN.md` → `/admin`: the sections of the admin home. A new
 * section (announcements, partners, promos, banners) becomes one more entry
 * here — the grid and the screen stay as they are.
 */
export const ADMIN_SECTIONS: readonly AdminSection[] = [
  {
    href: "/admin/collections",
    label: messages.web.admin.nav.collections,
    hint: t("collectionsHint"),
    icon: <Heart size={24} />,
  },
  {
    href: "/admin/tags",
    label: messages.web.admin.nav.tags,
    hint: t("tagsHint"),
    icon: <Star size={24} />,
  },
];

/**
 * The home of `/admin`: a heading and a grid of section tiles. Every tile is a
 * real `<a href>`, so the section opens in a new tab and has its own address;
 * the grid is CSS (`admin.module.css`) and never measures card widths in JS
 * (`docs/ui-rules.md` п. 15). The list of sections is a config, not markup.
 */
export function AdminHome() {
  return (
    <Column size="wide" flexGrow={1} paddingVertical="$section-gap">
      <YStack gap="$grid-gap">
        <YStack gap="$2">
          <Heading level={1} kind="display-sm">
            {t("heading")}
          </Heading>
          <Text kind="body" tone="muted">
            {t("hint")}
          </Text>
        </YStack>
        <nav aria-label={messages.web.admin.nav.label}>
          <ul className={styles.tiles}>
            {ADMIN_SECTIONS.map(function renderSection(section) {
              return (
                <li key={section.href}>
                  <a className={styles.tile} href={section.href}>
                    <span className={styles.tileIcon}>{section.icon}</span>
                    <Heading level={2}>{section.label}</Heading>
                    <Text kind="body" tone="muted">
                      {section.hint}
                    </Text>
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      </YStack>
    </Column>
  );
}

AdminHome.displayName = "AdminHome";
