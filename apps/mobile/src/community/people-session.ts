import type { UserSearchCard } from "@gift-list/contracts";

type ChangeKind = "relationship" | "subscription" | "blocked";
type CardPatch = (card: UserSearchCard) => UserSearchCard | null;
type Change = { revision: number; patch: CardPatch };

export function createPeopleSession() {
  let live = true;
  let revision = 0;
  const changes = new Map<string, Map<ChangeKind, Change>>();
  const actionListeners = new Set<(nick: string, patch: CardPatch) => void>();
  let actionInFlight: string | null = null;

  function reconcile(users: UserSearchCard[], after: number) {
    const updated: UserSearchCard[] = [];
    for (const user of users) {
      let next: UserSearchCard | null = user;
      for (const change of changes.get(user.nick)?.values() ?? []) {
        if (next !== null && change.revision > after) next = change.patch(next);
      }
      if (next !== null) updated.push(next);
    }
    return updated;
  }

  return {
    start() { live = true; },
    stop() {
      live = false;
      changes.clear();
      actionInFlight = null;
    },
    isLive() { return live; },
    getRevision() { return revision; },
    record(nick: string, kind: ChangeKind, patch: CardPatch) {
      if (!live) return;
      const person = changes.get(nick) ?? new Map<ChangeKind, Change>();
      person.set(kind, { revision: ++revision, patch });
      changes.set(nick, person);
      for (const listener of actionListeners) listener(nick, patch);
    },
    subscribeActions(listener: (nick: string, patch: CardPatch) => void) {
      actionListeners.add(listener);
      return function unsubscribe() { actionListeners.delete(listener); };
    },
    startAction(nick: string) {
      if (!live || actionInFlight !== null) return false;
      actionInFlight = nick;
      return true;
    },
    finishAction(nick: string) {
      if (actionInFlight === nick) actionInFlight = null;
    },
    reconcile,
  };
}
