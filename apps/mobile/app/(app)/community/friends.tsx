/**
 * Interim bridge of Story 6.9 / D-69: «Сообщество» now opens
 * `/community/friends`, while the section's own pages arrive with Story 4.8.
 * Until then the address shows the existing friends screen unchanged — one screen
 * module, not a copy — so the new navigation never leads to «не найдено». Story
 * 4.8 replaces this file with the `/community` layout and its pages; the old
 * `(tabs)/friends.tsx` then leaves with the redirects.
 */
export { default } from "../(tabs)/friends";
