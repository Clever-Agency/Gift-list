/**
 * The old app addresses of the 29.11 UI review, answered by Next.js before the
 * SPA fallback (`ARCHITECTURE-SPINE.md` → AD-33, Story 6.9, CLE-152/П4.6). Direct
 * visits, bookmarks and old letters never reach the app shell for these paths;
 * the browser lands on the new address. Next.js passes the query string through,
 * so `/profile?emailChanged=1` keeps the outcome of the email-change letter and
 * `/search?q=…` keeps the seeded search.
 *
 * The in-app half of the same list is `apps/mobile/src/navigation/legacy-paths.ts`;
 * the four SPA route files there mount `LegacyRedirect`.
 */
export const LEGACY_REDIRECTS = [
  // Exact before the shorter prefix, so the address is never swallowed twice.
  { source: "/friends/contacts", destination: "/community/contacts" },
  { source: "/profile", destination: "/settings/personal" },
  { source: "/friends", destination: "/community/friends" },
  { source: "/search", destination: "/community/search" },
] as const;

/** The `redirects()` answer of `next.config.ts`; a temporary redirect is enough. */
export function legacyRedirects() {
  return LEGACY_REDIRECTS.map(function temporary(redirect) {
    return { ...redirect, permanent: false };
  });
}
