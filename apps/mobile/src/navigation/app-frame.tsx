import { AppShell } from "@gift-list/ui";
import type { ReactNode } from "react";
import { useTranslations } from "use-intl";
import { useAuth } from "@/session/auth-context";
import { AppTabBar } from "./app-tab-bar";
import { useInviteBadgeOptional } from "./invite-badge";
import { SidebarNav } from "./sidebar-nav";

export type AppFrameProps = {
  /** The stack of signed-in screens or the one not-found page. */
  children?: ReactNode;
};

/**
 * AD-30: the one frame of the signed-in app — `AppShell`, the side menu
 * (`SidebarNav`) and the bottom bar (`AppTabBar`) around the whole `(app)` stack.
 * The screens that are opened without a session, such as the public wishlist of
 * a link, keep the same frame but get no navigation: the shell then reserves no
 * bar height either, so the page keeps its own bottom safe area. A failed
 * session read (`error`) counts as «not proven» (CLE-161): the shared
 * «Нет связи с сервером» screen then stands alone, without the side menu or the
 * bottom bar, until «Повторить» reads the session again.
 *
 * The frame reads the invite count through the optional hook, so the root
 * «не найдено» can use it outside `InviteBadgeProvider` and simply shows no
 * badge.
 */
export function AppFrame({ children }: AppFrameProps) {
  const common = useTranslations("common");
  const auth = useAuth();
  const invites = useInviteBadgeOptional();
  // Only `ready` proves the session. `loading` is not a signed-in screen yet, so
  // a guest who opens the public wishlist never sees a flash of the navigation;
  // `error` hides it too: guarded routes then show the one «Нет связи с сервером»
  // screen with «Повторить», and a side menu or a bar next to it looks like a
  // broken layout and promises sections that cannot be opened. The retry turns
  // the state back to `loading`, then `ready`, and the navigation returns.
  const signedIn = auth.state.status === "ready";
  const requestsCount = invites?.count ?? null;

  return (
    <AppShell
      testID="app-shell"
      skipLabel={common("skipToContent")}
      sidebar={signedIn ? <SidebarNav requestsCount={requestsCount} /> : undefined}
      tabBar={signedIn ? <AppTabBar requestsCount={requestsCount} /> : undefined}
    >
      {children}
    </AppShell>
  );
}

AppFrame.displayName = "AppFrame";
