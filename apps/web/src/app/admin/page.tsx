import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createTranslator } from "next-intl";
import { DEFAULT_LOCALE } from "@gift-list/contracts";
import { getWebMessages } from "@gift-list/contracts/web-messages";
import { getBrandName } from "@/lib/env";
import { requireAdmin } from "@/lib/admin";
import { AdminHome } from "./admin-home";

const messages = getWebMessages(DEFAULT_LOCALE);
const t = createTranslator({ locale: DEFAULT_LOCALE, messages, namespace: "web.admin" });

export function generateMetadata(): Metadata {
  return {
    title: t("title", { brand: getBrandName() }),
    robots: { index: false, follow: false },
  };
}

/**
 * Story 10.3: the home of `/admin` — a grid of section tiles. The gate runs
 * once more here (the layout has its own), so the content is rendered only for
 * an ADMIN. The sections themselves live on their own addresses
 * (`/admin/collections`, `/admin/tags`); the list of tiles is a config.
 */
export default async function AdminHomePage() {
  const gate = await requireAdmin();
  if (!gate.ok) notFound();

  return <AdminHome />;
}

AdminHomePage.displayName = "AdminHomePage";
