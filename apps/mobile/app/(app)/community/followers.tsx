import { SubscriptionListPage } from "@/community/subscription-list-page";

/**
 * «Мои подписчики» `/community/followers` (CLE-153/П5.4, D-68, D-81): its own page
 * of «Сообщества» with its own `h1`, the section row above with the counters and
 * the subscribers list. Rows are links to `/u/{ник}` with the chip «Подписан на
 * вас» / «Взаимная подписка»; «Подписаться» в ответ и «Убрать подписчика» — в ⋮
 * (`EXPERIENCE.md` → Followers и «Отношение → статус и меню»).
 */
export default function CommunityFollowersScreen() {
  return <SubscriptionListPage kind="followers" />;
}

CommunityFollowersScreen.displayName = "CommunityFollowersScreen";
