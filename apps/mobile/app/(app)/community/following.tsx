import { SubscriptionListPage } from "@/community/subscription-list-page";

/**
 * «Я подписан» `/community/following` (CLE-153/П5.4, D-68, D-81): its own page of
 * «Сообщества» with its own `h1`, the section row above with the counters and the
 * subscriptions list. Rows are links to `/u/{ник}`; «Отписаться» is in the ⋮ menu
 * (`EXPERIENCE.md` → Отношение → статус и меню).
 */
export default function CommunityFollowingScreen() {
  return <SubscriptionListPage kind="following" />;
}

CommunityFollowingScreen.displayName = "CommunityFollowingScreen";
