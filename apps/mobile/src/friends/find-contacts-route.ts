/**
 * Story 6.5 (address changed by Story 6.9 / CLE-152/П4.6): in a browser «Найти
 * знакомых» opens its own screen, which explains that the contacts sync lives in
 * the phone app and offers the existing search by nick. Story 8.1 (the contacts
 * sync itself) is not here yet, so the phone keeps the current shortcut to
 * `/community/search` — `find-contacts-route.native.ts` is that twin.
 */
export type FindContactsRoute = "/community/contacts" | "/community/search";

export function findContactsRoute(): FindContactsRoute {
  return "/community/contacts";
}
