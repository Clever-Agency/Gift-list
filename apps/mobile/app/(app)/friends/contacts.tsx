import { LegacyRedirect } from "@/navigation/legacy-redirect";

/**
 * Story 6.9 (CLE-152/П4.6): «Найти знакомых» moved to `/community/contacts`.
 * The old address stays as a redirect for old links.
 */
export default function FindContactsRedirect() {
  return <LegacyRedirect from="/friends/contacts" />;
}

FindContactsRedirect.displayName = "FindContactsRedirect";
