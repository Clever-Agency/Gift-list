import { CircleScreen } from "@/community/circle-screen";

/**
 * «Я подписан» `/community/following` (CLE-153/П5.1, D-68, D-81): its own address
 * of «Сообщества», so «назад», a bookmark and a link from a letter open the page
 * itself and the section row marks «Я подписан». Until П5.4 splits the
 * subscriptions list out of the old screen, the page shows that list on its own
 * half; the address, the title and the counter are already this page's.
 */
export default function CommunityFollowingScreen() {
  return <CircleScreen section="following" />;
}

CommunityFollowingScreen.displayName = "CommunityFollowingScreen";
