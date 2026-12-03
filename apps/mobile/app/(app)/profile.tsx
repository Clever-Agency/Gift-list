import { LegacyRedirect } from "@/navigation/legacy-redirect";

/**
 * Story 6.9 (D-72, CLE-152/П4.6): the old «Профиль» tab is gone — its form lives
 * at `/settings/personal`. The address stays as a redirect so old letters and
 * links keep working; `?emailChanged=1` and `?error=…` arrive at the new page.
 */
export default function ProfileRedirect() {
  return <LegacyRedirect from="/profile" />;
}

ProfileRedirect.displayName = "ProfileRedirect";
