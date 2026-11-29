import { CircleScreen } from "@/community/circle-screen";

/**
 * «Мои подписчики» `/community/followers` (CLE-153/П5.1, D-68, D-81): its own
 * address of «Сообщества»; the section row marks «Мои подписчики». Until П5.4
 * splits the subscriptions list out of the old screen, the page shows that list
 * on its own half; the address, the title and the counter are already this
 * page's.
 */
export default function CommunityFollowersScreen() {
  return <CircleScreen section="followers" />;
}

CommunityFollowersScreen.displayName = "CommunityFollowersScreen";
