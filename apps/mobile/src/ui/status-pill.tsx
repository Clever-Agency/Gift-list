import { StatusPill as UiStatusPill } from "@gift-list/ui";
import { useTranslations } from "use-intl";

const STATUSES = { CLOSED: "closed" } as const;

/**
 * AD-12 status, always spelled out (`DESIGN.md` → StatusPill). Not a button. The look is
 * `StatusPill` of `@gift-list/ui`; this wrapper maps the wire status and the catalogue text.
 *
 * Only «Получен» is ever spelled out in the app: «Открыт» is not shown (D-77) and a
 * reservation is a lock on the photo (`PhotoOverlay`), so the wrapper takes just
 * `CLOSED` and the catalogue keeps one status word. A generic pill with all three
 * states stays in `@gift-list/ui` for Next pages.
 */
export function StatusPill({ status }: { status: "CLOSED" }) {
  const t = useTranslations("app.gift.status");
  return <UiStatusPill status={STATUSES[status]} label={t(status)} />;
}

StatusPill.displayName = "StatusPill";
