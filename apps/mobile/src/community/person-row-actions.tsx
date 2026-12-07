import type { ProfileInviteCooldown, ProfileRelationship, UserSearchCard } from "@gift-list/contracts";
import { restoreFocus, type FocusTarget, type OverflowMenuItem } from "@gift-list/ui";
import { useEffect, useRef, useState, type RefObject } from "react";
import { useTranslations } from "use-intl";
import type { ClientResult } from "@/api/client";
import { cancelFriendInvite, removeFriend } from "@/api/circle";
import type { CommunitySession } from "@/community/community-session";
import { removeSectionPerson } from "@/community/section-pages";
import { focusNeighbour } from "@/friends/circle-list";
import { requestBlock } from "@/profile/block-action";
import { BlockConfirm } from "@/profile/block-confirm";
import {
  optimisticRelation,
  requestRelationshipAction,
  type RelationshipAction,
} from "@/profile/relationship-action";
import {
  requestSubscriptionAction,
  type SubscriptionAction,
} from "@/profile/subscription-action";
import { mutationErrorMessage } from "@/session/form-issue";
import { ConfirmDialog } from "@/ui/confirm-dialog";

/** A failed read or action: the transport, the envelope or a broken contract. */
type FailedRequest =
  | { ok: false; invalid: true }
  | Exclude<ClientResult<unknown>, { ok: true }>;

/** Story 4.5: a block confirm takes the person away and remembers the rows next to them. */
type BlockTarget = { card: UserSearchCard; rows: UserSearchCard[] };

/**
 * The same card with one relation field replaced. The contract has no `null`
 * cooldown, so a closed window drops the key instead of writing `undefined`.
 */
function withRelation(
  card: UserSearchCard,
  relationship: ProfileRelationship,
  inviteCooldown: ProfileInviteCooldown | null,
): UserSearchCard {
  const next: UserSearchCard = { ...card, relationship };
  if (inviteCooldown === null) delete next.inviteCooldown;
  else next.inviteCooldown = inviteCooldown;
  return next;
}

/** The same card with the subscription switch replaced; `true` is «Отписаться». */
function withSubscription(card: UserSearchCard, subscribed: boolean): UserSearchCard {
  return { ...card, subscribed };
}

export type PersonRowToast = { message: string; tone: "info" | "error" };

/** Общие действия строки человека в результатах поиска и сверки контактов. */
export function usePersonRowActions({
  session,
  updateUsers,
  updateConfirmedUsers = updateUsers,
  expireSession,
  headingNode,
  onToast: setToast,
}: {
  session: CommunitySession;
  updateConfirmedUsers?: (update: (users: UserSearchCard[]) => UserSearchCard[]) => void;
  updateUsers: (update: (users: UserSearchCard[]) => UserSearchCard[]) => void;
  expireSession: () => Promise<boolean>;
  headingNode: RefObject<FocusTarget | null>;
  onToast: (toast: PersonRowToast | null) => void;
}) {
  const search = useTranslations("app.search");
  const profile = useTranslations("app.profile");
  const friends = useTranslations("app.friends");
  const common = useTranslations("common");
  const [blockTarget, setBlockTarget] = useState<BlockTarget | null>(null);
  const [blockBusy, setBlockBusy] = useState(false);
  const [friendTarget, setFriendTarget] = useState<UserSearchCard | null>(null);
  const [friendBusy, setFriendBusy] = useState(false);
  const menuNodes = useRef(new Map<string, FocusTarget | null>());

  const applyConfirmed = useRef(updateConfirmedUsers);
  useEffect(function useLatestUpdater() {
    applyConfirmed.current = updateConfirmedUsers;
  });

  useEffect(function observeConfirmedActions() {
    return session.subscribeActions(function applySuccessfulAction(nick, patch) {
      applyConfirmed.current(function updateCurrentRows(current) {
        return current.flatMap(function updatePerson(card) {
          if (card.nick !== nick) return [card];
          const next = patch(card);
          return next === null ? [] : [next];
        });
      });
    });
  }, [session]);

  /** A failed mutation: its catalog sentence, or the expired session it found. */
  async function reportFailure(result: FailedRequest) {
    if ("network" in result) {
      setToast({ message: profile("subscription.network"), tone: "error" });
      return;
    }
    if ("invalid" in result) {
      setToast({ message: common("errors.generic"), tone: "error" });
      return;
    }
    if (result.code === "UNAUTHENTICATED") {
      await expireSession();
      return;
    }
    setToast({ message: mutationErrorMessage(result, common), tone: "error" });
  }

  function startAction(card: UserSearchCard): boolean {
    if (!session.startAction(card.nick)) return false;
    setToast(null);
    return true;
  }

  function finishAction(card: UserSearchCard) {
    session.finishAction(card.nick);
  }

  /** The row that stays puts focus back on its own ⋮; the opened menu just closed. */
  function focusSameRow(personNick: string) {
    setTimeout(function moveFocus() {
      restoreFocus(menuNodes.current.get(personNick) ?? headingNode.current);
    }, 0);
  }

  /** The neighbour's ⋮ gets focus after a row disappears, else the page title. */
  function focusAfterRemoval(rows: readonly UserSearchCard[], personNick: string) {
    const next = focusNeighbour(
      rows.map(function rowNick(item) {
        return item.nick;
      }),
      personNick,
    );
    setTimeout(function moveFocus() {
      restoreFocus(next === null ? headingNode.current : (menuNodes.current.get(next) ?? headingNode.current));
    }, 0);
  }

  function registerMenuNode(personNick: string, node: FocusTarget | null) {
    menuNodes.current.set(personNick, node);
  }

  /**
   * Replaces one card of the newest answer. A card that left the list (the
   * query moved on) simply keeps the list as it is: an answer never resurrects
   * a person the current search no longer returns.
   */
  function updateCard(personNick: string, apply: (card: UserSearchCard) => UserSearchCard) {
    updateUsers(function applyToCard(current) {
      return current.map((card) => (card.nick === personNick ? apply(card) : card));
    });
  }

  /**
   * Story 4.1.3 / 4.2.3 / CLE-89: the profile's relation automaton on one search
   * row. The optimistic chip is rolled back on every failure; the invite answer
   * carries no profile, so the card is updated in place and no `/u/:nick` read
   * or wish read follows (NFR-3). A `INVITE_COOLDOWN` shows the server's hours
   * on the card when it named them.
   */
  async function relationshipAction(user: UserSearchCard, kind: RelationshipAction) {
    if (!startAction(user)) return;
    const requestedNick = user.nick;
    const previous = {
      relationship: user.relationship,
      inviteCooldown: user.inviteCooldown ?? null,
    };

    const optimistic = optimisticRelation(kind);
    updateCard(requestedNick, function applyOptimistic(card) {
      return withRelation(card, optimistic.relationship, optimistic.inviteCooldown);
    });

    const result = await requestRelationshipAction(kind, requestedNick, {
      relationship: profile,
      common,
    }).finally(function release() {
      finishAction(user);
    });

    if (!session.isLive()) return;

    if (result.status === "friends") {
      session.record(requestedNick, "relationship", function applyFriendship(card) {
        return withRelation(card, "FRIENDS", null);
      });
      setToast({
        message: profile("relationship.toast.friends", { name: user.displayName }),
        tone: "info",
      });
      focusSameRow(requestedNick);
      return;
    }
    if (result.status === "pending") {
      session.record(requestedNick, "relationship", function applyPending(card) {
        return withRelation(card, "OUTGOING_PENDING", null);
      });
      setToast({ message: profile("relationship.toast.invited"), tone: "info" });
      focusSameRow(requestedNick);
      return;
    }
    if (result.status === "rejected") {
      // The rejection window is written in the same transaction (AD-10 step 3);
      // a search row keeps the estimate because no profile read follows.
      session.record(requestedNick, "relationship", function applyRejection(card) {
        return withRelation(card, "NONE", result.inviteCooldown);
      });
      focusSameRow(requestedNick);
      return;
    }

    function rollback(card: UserSearchCard): UserSearchCard {
      return withRelation(card, previous.relationship, previous.inviteCooldown);
    }

    if (result.status === "cooldown") {
      if (result.inviteCooldown !== null) {
        const cooldown = result.inviteCooldown;
        session.record(requestedNick, "relationship", function applyCooldown(card) {
          return withRelation(card, "NONE", cooldown);
        });
      } else {
        updateCard(requestedNick, rollback);
      }
      setToast({ message: result.message, tone: "error" });
      focusSameRow(requestedNick);
      return;
    }
    updateCard(requestedNick, rollback);
    focusSameRow(requestedNick);

    if (result.status === "expired") {
      await expireSession();
      return;
    }
    if (result.status === "missing") {
      setToast({ message: common("errors.code.NOT_FOUND"), tone: "error" });
      return;
    }
    setToast({ message: result.message, tone: "error" });
  }

  /**
   * Story 4.2.2: the sender withdraws the invite from the row's menu. The row
   * stays and returns to «нет связи»; a failure puts the previous relation back.
   */
  async function cancelInvite(user: UserSearchCard) {
    if (!startAction(user)) return;
    const requestedNick = user.nick;
    const previous = {
      relationship: user.relationship,
      inviteCooldown: user.inviteCooldown ?? null,
    };
    updateCard(requestedNick, function applyOptimistic(card) {
      return withRelation(card, "NONE", null);
    });

    const result = await cancelFriendInvite(requestedNick).finally(function release() {
      finishAction(user);
    });

    if (!session.isLive()) return;

    if (result.ok) {
      session.record(requestedNick, "relationship", function clearInvite(card) {
        return withRelation(card, "NONE", null);
      });
      // `CANCELLED` and the idempotent `ALREADY_CANCELLED` are both successes.
      setToast({ message: friends("toast.inviteCancelled"), tone: "info" });
      focusSameRow(requestedNick);
      return;
    }
    updateCard(requestedNick, function rollback(card) {
      return withRelation(card, previous.relationship, previous.inviteCooldown);
    });
    focusSameRow(requestedNick);
    await reportFailure(result);
  }

  /**
   * Story 4.6 (FR-46, AD-19): one subscription press on a search row, the same
   * switch the profile shows. The optimistic flag is the requested state and
   * every failure rolls it back. No profile and no wishlist is read after the
   * answer: a subscription opens only `PUBLIC`, which the server has already
   * filtered (NFR-3).
   */
  async function subscriptionAction(user: UserSearchCard, kind: SubscriptionAction) {
    if (!startAction(user)) return;
    const requestedNick = user.nick;
    const previous = user.subscribed ?? false;
    const desired = kind === "subscribe";
    if (previous === desired) {
      finishAction(user);
      return;
    }

    updateCard(requestedNick, function applyOptimisticSubscription(card) {
      return withSubscription(card, desired);
    });

    const result = await requestSubscriptionAction(kind, requestedNick, { profile, common }).finally(
      function release() {
        finishAction(user);
      },
    );

    if (!session.isLive()) return;

    if (result.status === "subscribed" || result.status === "unsubscribed") {
      const subscribed = result.status === "subscribed";
      session.record(requestedNick, "subscription", function applySubscriptionAnswer(card) {
        return withSubscription(card, subscribed);
      });
      setToast({
        message: profile(
          result.status === "subscribed"
            ? "subscription.toast.subscribed"
            : "subscription.toast.unsubscribed",
        ),
        tone: "info",
      });
      focusSameRow(requestedNick);
      return;
    }

    updateCard(requestedNick, function rollbackSubscription(card) {
      return withSubscription(card, previous);
    });
    focusSameRow(requestedNick);

    if (result.status === "expired") {
      await expireSession();
      return;
    }
    if (result.status === "missing") {
      setToast({ message: common("errors.code.NOT_FOUND"), tone: "error" });
      return;
    }
    setToast({ message: result.message, tone: "error" });
  }

  function askRemoveFriend(user: UserSearchCard) {
    setToast(null);
    setFriendTarget(user);
  }

  /**
   * Story 4.4: either side removes the friendship; the confirm has said so. The
   * person stays in the search answer with no relation left, as after a block
   * they would disappear (AD-7).
   */
  async function removeFriendAction(user: UserSearchCard) {
    if (!startAction(user)) return;
    const requestedNick = user.nick;
    const previous = {
      relationship: user.relationship,
      inviteCooldown: user.inviteCooldown ?? null,
    };
    updateCard(requestedNick, function applyOptimistic(card) {
      return withRelation(card, "NONE", null);
    });

    const result = await removeFriend(requestedNick).finally(function release() {
      finishAction(user);
    });

    if (!session.isLive()) return;

    if (result.ok) {
      session.record(requestedNick, "relationship", function clearFriendship(card) {
        return withRelation(card, "NONE", null);
      });
      // `REMOVED` and the idempotent `ALREADY_REMOVED` are both successes.
      setFriendTarget(null);
      setToast({
        message: friends("toast.friendRemoved", { name: user.displayName }),
        tone: "info",
      });
      focusSameRow(requestedNick);
      return;
    }
    updateCard(requestedNick, function rollback(card) {
      return withRelation(card, previous.relationship, previous.inviteCooldown);
    });
    setFriendTarget(null);
    focusSameRow(requestedNick);
    await reportFailure(result);
  }

  function askBlock(user: UserSearchCard, rows: UserSearchCard[]) {
    setToast(null);
    setBlockTarget({ card: user, rows });
  }

  /**
   * Story 4.5 (FR-24): one block press on a search row. The row leaves the
   * answer at once — after the block the person is hidden from search in both
   * directions (AD-7) — and every failure puts the whole previous answer back.
   */
  async function blockAction(target: BlockTarget) {
    const { card } = target;
    if (!startAction(card)) return;
    const requestedNick = card.nick;
    const remaining = target.rows.filter((row) => row.nick !== requestedNick);
    updateUsers(function dropRow(current) {
      return current === target.rows ? remaining : current;
    });

    const result = await requestBlock(requestedNick, { profile, common }).finally(function release() {
      finishAction(card);
    });

    if (!session.isLive()) return;

    if (result.status === "blocked") {
      // `BLOCKED` and the idempotent `ALREADY_BLOCKED` are both successes.
      // A block cuts the friendship, subscriptions and invites, so the person
      // leaves every list of the section at once.
      session.record(requestedNick, "blocked", function removeBlockedPerson() { return null; });
      removeSectionPerson(requestedNick);
      setBlockTarget(null);
      setToast({ message: friends("toast.blocked", { name: card.displayName }), tone: "info" });
      focusAfterRemoval(target.rows, requestedNick);
      return;
    }

    updateUsers(function restoreRows(current) {
      return current === remaining ? target.rows : current;
    });
    setBlockTarget(null);
    if (result.status === "expired") {
      await expireSession();
      return;
    }
    if (result.status === "missing") {
      setToast({ message: common("errors.code.NOT_FOUND"), tone: "error" });
      return;
    }
    setToast({ message: result.message, tone: "error" });
  }

  /** The ⋮ of a search row: one action per state of the relation, block last. */
  function menu(user: UserSearchCard, rows: UserSearchCard[]): OverflowMenuItem[] {
    const items: OverflowMenuItem[] = [];
    if (user.relationship === "FRIENDS") {
      items.push({
        key: "remove-friend",
        label: friends("menu.removeFriend"),
        destructive: true,
        onPress: function askRemove() {
          askRemoveFriend(user);
        },
      });
    } else if (user.relationship === "INCOMING_PENDING") {
      items.push({
        key: "accept-invite",
        label: profile("relationship.acceptInvite"),
        onPress: function accept() {
          void relationshipAction(user, "accept");
        },
      });
      items.push({
        key: "reject-invite",
        label: profile("relationship.rejectInvite"),
        onPress: function reject() {
          void relationshipAction(user, "reject");
        },
      });
    } else if (user.relationship === "OUTGOING_PENDING") {
      items.push({
        key: "cancel-invite",
        label: friends("actions.cancel"),
        onPress: function cancel() {
          void cancelInvite(user);
        },
      });
    } else {
      // A live rejection window keeps the invite row in place, muted and with
      // its remaining hours: the menu never hides a reason (A-16).
      const cooldown = user.inviteCooldown ?? null;
      items.push({
        key: "invite",
        label: search("menu.invite"),
        disabled: cooldown !== null,
        ...(cooldown === null
          ? {}
          : { hint: profile("relationship.cooldown", { hours: cooldown.hours }) }),
        onPress: function invite() {
          void relationshipAction(user, "add");
        },
      });
    }

    // A friend already sees more than a subscriber (EXPERIENCE, Story 4.6).
    if (user.relationship !== "FRIENDS") {
      const subscribed = user.subscribed ?? false;
      items.push({
        key: subscribed ? "unsubscribe" : "subscribe",
        label: profile(subscribed ? "subscription.unsubscribe" : "subscription.subscribe"),
        onPress: function toggleSubscription() {
          void subscriptionAction(user, subscribed ? "unsubscribe" : "subscribe");
        },
      });
    }

    items.push({
      key: "block",
      label: friends("menu.block"),
      destructive: true,
      onPress: function block() {
        askBlock(user, rows);
      },
    });
    return items;
  }

  /**
   * The one chip a search row shows: the live rejection, the outgoing invite
   * («Ожидает ответа», as tall as a button) or the friendship. An incoming
   * invite has no chip — its answer lives in the menu; the viewer's own card has
   * none either (`DESIGN.md` → PersonRow).
   */
  function rowChip(user: UserSearchCard, ownProfile: boolean): { label: string; size?: "control" } | undefined {
    if (ownProfile) return undefined;
    if (user.inviteCooldown?.rejected === true) {
      return { label: profile("relationship.chips.REJECTED") };
    }
    if (user.relationship === "OUTGOING_PENDING") {
      return { label: profile("relationship.chips.OUTGOING_PENDING"), size: "control" };
    }
    if (user.relationship === "FRIENDS") {
      return { label: profile("relationship.chips.FRIENDS") };
    }
    return undefined;
  }

  const dialogs = (
    <>
      <ConfirmDialog
        variant="confirm"
        visible={friendTarget !== null}
        title={friends("removeFriend.title", { name: friendTarget?.displayName ?? "" })}
        body={friends("removeFriend.body")}
        confirmLabel={friends("removeFriend.confirm")}
        cancelLabel={friends("removeFriend.cancel")}
        busy={friendBusy}
        onConfirm={function confirmRemoveFriend() {
          if (friendTarget === null) return;
          setFriendBusy(true);
          void removeFriendAction(friendTarget).finally(function release() {
            setFriendBusy(false);
          });
        }}
        onCancel={function cancelRemoveFriend() {
          if (friendBusy) return;
          setFriendTarget(null);
        }}
        onClosed={function friendConfirmClosed() {
          setFriendBusy(false);
        }}
      />
      <BlockConfirm
        name={blockTarget?.card.displayName ?? null}
        busy={blockBusy}
        onConfirm={function confirmBlock() {
          if (blockTarget === null) return;
          setBlockBusy(true);
          void blockAction(blockTarget).finally(function release() {
            setBlockBusy(false);
          });
        }}
        onCancel={function cancelBlock() {
          if (blockBusy) return;
          setBlockTarget(null);
        }}
        onClosed={function blockClosed() {
          setBlockBusy(false);
        }}
      />
    </>
  );

  return { menu, rowChip, registerMenuNode, dialogs };
}
