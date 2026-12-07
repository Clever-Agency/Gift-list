// AD-31 (CLE-157, D-82): the one fallback chain of editorial content and tag
// captions. Rules only: no Prisma, no React/Next.js here (AD-1). The store
// selects the translation rows; this module decides which row the request sees,
// so collections, ideas and tags cannot drift apart.
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from "@gift-list/contracts";

/** The only field the chain needs: a locale key of one translation row. */
export type LocalizedRow = {
  readonly locale: string;
};

/** Unicode code units, so the "any translation" step is deterministic. */
function compareCodeUnits(left: string, right: string): number {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function findLocale<T extends LocalizedRow>(
  rows: readonly T[],
  locale: string,
): T | undefined {
  return rows.find(function matchesLocale(row) {
    return row.locale === locale;
  });
}

/**
 * AD-31: the row the request reads — the requested locale, then
 * `DEFAULT_LOCALE` (`ru`), then any stored translation.
 *
 * "Any" walks `SUPPORTED_LOCALES` in declared order first, so a language the app
 * already lists wins over a stale row for a language that was never enabled;
 * remaining unknown locales are compared in Unicode code units, so the answer
 * does not depend on insertion order. `null` only when the entity has no
 * translation at all (a row written before the admin forms learned to store
 * translations during the expand phase).
 */
export function pickLocalized<T extends LocalizedRow>(
  rows: readonly T[],
  locale: string,
): T | null {
  if (rows.length === 0) return null;

  const requested = findLocale(rows, locale);
  if (requested !== undefined) return requested;

  const base = findLocale(rows, DEFAULT_LOCALE);
  if (base !== undefined) return base;

  for (const supported of SUPPORTED_LOCALES) {
    const row = findLocale(rows, supported);
    if (row !== undefined) return row;
  }

  return (
    [...rows].sort(function compareLocales(left, right) {
      return compareCodeUnits(left.locale, right.locale);
    })[0] ?? null
  );
}

/**
 * AD-31: a collection is published only when its own text and the text of every
 * idea exist in the default locale. The check looks at the translation table
 * only: a legacy column is not a base translation, otherwise a collection could
 * be published before anyone wrote its main-language text.
 */
export function hasBaseTranslation(rows: readonly LocalizedRow[]): boolean {
  return findLocale(rows, DEFAULT_LOCALE) !== undefined;
}
