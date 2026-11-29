import { RequestsPage } from "@/community/requests-page";

/**
 * «Запросы» `/community/requests` (CLE-153/П5.5, D-68, D-81): its own address of
 * «Сообщества»; the section row marks «Запросы (N)». Incoming friend requests and
 * the outgoing pending ones are two blocks of one page, and every row is a link to
 * the profile.
 */
export default function CommunityRequestsScreen() {
  return <RequestsPage />;
}

CommunityRequestsScreen.displayName = "CommunityRequestsScreen";
