import { Button, EmptyState, Text, YStack, type FocusTarget } from "@gift-list/ui";
import type { RefObject } from "react";
import { useTranslations } from "use-intl";
import { PersonItem } from "@/community/circle-list-views";
import type { CommunitySession } from "@/community/community-session";
import { usePersonRowActions, type PersonRowToast } from "@/community/person-row-actions";
import { useContactsDiscovery } from "@/community/use-contacts-discovery";
import { copyMyInviteLink } from "@/invite/copy-link";
import { openContactSettings } from "@/platform/contacts";

export function NativeContacts({
  session,
  expireSession,
  headingNode,
  onToast,
}: {
  session: CommunitySession;
  expireSession: () => Promise<boolean>;
  headingNode: RefObject<FocusTarget | null>;
  onToast: (toast: PersonRowToast | null) => void;
}) {
  const t = useTranslations("app.findContacts");
  const invite = useTranslations("app.invite");
  const wishlist = useTranslations("app.myWishlist");
  const { phase, users, setUsers, canAskAgain, checkContacts } = useContactsDiscovery(session, expireSession);
  const rows = usePersonRowActions({ session, updateUsers: setUsers, expireSession, headingNode, onToast });
  const busy = phase === "checking" || phase === "syncing";
  const failure = phase === "syncError" || phase === "clearError" || phase === "rateLimited";

  function askAccess() {
    void checkContacts("request");
  }

  function refresh() {
    void checkContacts("refresh");
  }

  async function openSettings() {
    try {
      await openContactSettings();
    } catch {
      onToast({ message: t("settingsError"), tone: "error" });
    }
  }

  async function copyInvitation() {
    const result = await copyMyInviteLink();
    onToast({
      message: result === "copied" ? invite("copyDone") : wishlist("copyLinkFailed"),
      tone: result === "copied" ? "info" : "error",
    });
  }

  return (
    <YStack gap="$grid-gap">
      {busy ? <Text tone="muted" aria-live="polite">{t(phase)}</Text> : null}
      {phase === "ask" ? (
        <>
          <Text tone="muted">{t("accessExplain")}</Text>
          <Button label={t("allow")} onPress={askAccess} />
        </>
      ) : null}
      {phase === "denied" || phase === "clearError" ? (
        <>
          <Text tone="muted">{t("denied")}</Text>
          {canAskAgain ? <Button label={t("allow")} onPress={askAccess} /> : null}
          <Button label={t("settings")} variant={canAskAgain ? "outline" : "primary"} onPress={openSettings} />
        </>
      ) : null}
      {failure ? (
        <>
          <Text tone="destructive" role="alert">{t(phase)}</Text>
          <Button label={t("retry")} variant="outline" onPress={refresh} />
        </>
      ) : null}
      {users.length > 0 ? (
        <YStack role="list">
          {users.map(function person(user, index) {
            const chip = rows.rowChip(user, false);
            return (
              <PersonItem
                key={user.nick}
                card={user}
                chip={chip?.label}
                chipSize={chip?.size}
                menu={rows.menu(user, users)}
                onMenuNode={rows.registerMenuNode}
                divider={index > 0}
                testIDPrefix="contact"
              />
            );
          })}
        </YStack>
      ) : null}
      {phase === "ready" && users.length === 0 ? (
        <EmptyState
          title={t("emptyTitle")}
          body={t("emptyBody")}
          action={<Button label={wishlist("copyInviteLink")} onPress={copyInvitation} />}
        />
      ) : null}
      {phase === "ready" ? <Button label={t("refresh")} variant="outline" onPress={refresh} /> : null}
      {rows.dialogs}
    </YStack>
  );
}

NativeContacts.displayName = "NativeContacts";
