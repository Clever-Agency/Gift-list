/**
 * The old app addresses of the 29.11 UI review and where they lead now
 * (`ARCHITECTURE-SPINE.md` → AD-33, Story 6.9, CLE-152/П4.6). One list for all
 * four route files of `app/` and for their tests; the web app holds the same
 * mapping for direct browser visits and old letters, which Next.js answers before
 * the SPA fallback.
 *
 * The query of the old address survives the move: the email-change letter lands on
 * `/settings/personal?emailChanged=1`, a stale link adds `?error=…`, and the old
 * search link carries `?q=`.
 */
export const LEGACY_REDIRECTS = {
  "/profile": "/settings/personal",
  "/friends": "/community/friends",
  "/friends/contacts": "/community/contacts",
  "/search": "/community/search",
} as const;

export type LegacyPath = keyof typeof LEGACY_REDIRECTS;

/** The new address of one old path. */
export function legacyRedirectTarget(path: LegacyPath): string {
  return LEGACY_REDIRECTS[path];
}

/** Router params as a query string: the first value of a repeated key wins. */
export function legacyRedirectParams(
  params: Record<string, string | string[] | undefined>,
): Record<string, string> {
  const query: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string") query[key] = value;
    else if (Array.isArray(value) && typeof value[0] === "string") query[key] = value[0];
  }
  return query;
}
