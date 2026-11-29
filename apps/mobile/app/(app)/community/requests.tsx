import { CircleScreen } from "@/community/circle-screen";

/**
 * «Запросы» `/community/requests` (CLE-153/П5.1, D-68, D-81): its own address of
 * «Сообщества»; the section row marks «Запросы (N)». Until П5.5 moves the
 * requests halves to this page, the page shows the requests list of the old
 * screen; the address, the title and the counter are already this page's.
 */
export default function CommunityRequestsScreen() {
  return <CircleScreen section="requests" />;
}

CommunityRequestsScreen.displayName = "CommunityRequestsScreen";
