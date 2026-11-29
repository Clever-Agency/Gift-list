"use client";

import type { SupportedLocale } from "@gift-list/contracts";
import { Button, Column, Heading, Text } from "@gift-list/ui";
import { PublicPageFrame } from "@/components/public-page-frame";

export type PublicNotFoundProps = {
  locale: SupportedLocale;
  /** The catalog sentence of the segment (`web.wishlist.notFound` / `web.invite.notFound`). */
  message: string;
  /**
   * Optional explanation under the sentence. The root 404 passes
   * `common.notFound.body`; `/l` and `/i` keep the single sentence.
   */
  body?: string;
  /** Optional way out of the dead end (`common.notFound.toHome` on the root 404). */
  action?: { href: string; label: string };
};

/**
 * The shared page-level 404 of the public shell (AD-12 ред. 2026-11-17, CLE-103).
 * `/l/[token]`, `/i/[token]` and the root boundary of the app call `notFound()`,
 * so Next answers a real HTTP 404 and renders this frame: the same `h1` sentence
 * from i18n and the same full `PublicPageFooter` as the found page, no owner, no
 * wishes and no actions. The root boundary adds the neutral `common.notFound`
 * body and «На главную» — the admin gate ends here too (Story 10.3, D-82).
 *
 * The document title stays the segment's `notFoundTitle`, produced by the
 * segment `not-found.tsx` `generateMetadata` because Next builds the 404
 * document's `<head>` from that boundary; Next injects `noindex` into every 404
 * itself. The frame itself is painted after hydration: Next 16 keeps the body of
 * the first 404 HTML empty.
 */
export function PublicNotFound({ locale, message, body, action }: PublicNotFoundProps) {
  return (
    <PublicPageFrame locale={locale}>
      <Column
        size="wide"
        flexGrow={1}
        paddingVertical="$section-gap"
        alignItems="center"
        gap="$grid-gap"
      >
        <Heading level={1} kind="display-sm" textAlign="center">
          {message}
        </Heading>
        {body ? (
          <Text kind="body" textAlign="center">
            {body}
          </Text>
        ) : null}
        {action ? <Button variant="secondary" href={action.href} label={action.label} /> : null}
      </Column>
    </PublicPageFrame>
  );
}

PublicNotFound.displayName = "PublicNotFound";
