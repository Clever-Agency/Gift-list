import { LegacyRedirect } from "@/navigation/legacy-redirect";

/**
 * Story 6.9 (CLE-152/П4.6): «Друзья» moved to `/community/friends`. The old tab
 * stays as a redirect for old builds and bookmarks.
 */
export default function FriendsRedirect() {
  return <LegacyRedirect from="/friends" />;
}

FriendsRedirect.displayName = "FriendsRedirect";
