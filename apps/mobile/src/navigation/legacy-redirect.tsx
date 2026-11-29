import { Redirect, useLocalSearchParams } from "expo-router";
import {
  legacyRedirectParams,
  legacyRedirectTarget,
  type LegacyPath,
} from "@/navigation/legacy-paths";

/**
 * The one body of every old address of Story 6.9 (CLE-152/П4.6): `/profile`,
 * `/friends`, `/friends/contacts` and `/search` stay as routes, but the screen
 * they mount is only this redirect to the new address. The query is kept, so the
 * email-change letter (`?emailChanged=1`), its stale-link error and the seeded
 * search (`?q=`) arrive where they are read now.
 */
export function LegacyRedirect({ from }: { from: LegacyPath }) {
  const params = useLocalSearchParams();
  return (
    <Redirect
      href={{ pathname: legacyRedirectTarget(from), params: legacyRedirectParams(params) }}
    />
  );
}

LegacyRedirect.displayName = "LegacyRedirect";
