import type { Metadata } from "next";
import { headers } from "next/headers";
import { getMessages } from "@gift-list/contracts";
import { PublicNotFound } from "@/components/public-not-found";
import { getBrandName } from "@/lib/env";
import { pageLocale } from "@/lib/request-locale";

/**
 * The one 404 boundary of the Next app (Story 10.3, D-82; `docs/ui-rules.md`
 * п. 18). `admin/layout.tsx` calls `notFound()` for an anonymous visitor, a USER
 * and a role-less account, so Next answers a real HTTP 404 and renders this
 * boundary: the same `PublicNotFound` shell and footer as `/l` and `/i`, never
 * the platform page and never a sign-in form.
 *
 * The copy is the neutral `common.notFound` of the app, not the admin catalog,
 * so the document does not hint that `/admin` exists. The same boundary answers
 * every other unmatched Next-owned URL; the SPA paths never reach it because the
 * rewrite serves `/spa-index.html` first (`src/lib/spa-paths.ts`).
 *
 * Next builds the 404 document's `<head>` from this boundary, so the title is
 * produced here; `noindex` is injected by Next for every 404. `pageLocale` keeps
 * `ru` outside `/l/*`: the Russian-only admin must not vary by `Accept-Language`
 * (AD-27).
 */
export async function generateMetadata(): Promise<Metadata> {
  const messages = getMessages(pageLocale(await headers()));

  return {
    title: `${messages.common.notFound.title} — ${getBrandName()}`,
  };
}

export default async function NotFound() {
  const locale = pageLocale(await headers());
  const copy = getMessages(locale).common.notFound;

  return (
    <PublicNotFound
      locale={locale}
      message={copy.title}
      body={copy.body}
      action={{ href: "/", label: copy.toHome }}
    />
  );
}

NotFound.displayName = "NotFound";
