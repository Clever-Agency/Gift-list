import { LegacyRedirect } from "@/navigation/legacy-redirect";

/**
 * Story 6.9 (CLE-152/П4.6): search lives inside «Сообщество» at
 * `/community/search`. The old address stays as a redirect and keeps `?q=`, so
 * an old link opens the same search.
 */
export default function SearchRedirect() {
  return <LegacyRedirect from="/search" />;
}

SearchRedirect.displayName = "SearchRedirect";
