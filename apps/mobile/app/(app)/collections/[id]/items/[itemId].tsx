import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslations } from "use-intl";
import { fetchCollectionItem } from "@/api/collections";
import { useAuth } from "@/session/auth-context";
import { signOutErrorMessage } from "@/session/form-issue";
import { paramValue } from "@/session/return-path";
import {
  CollectionItemScreen,
  type CollectionItemState,
} from "@/ui/collection-item-screen";
import { SessionErrorScreen } from "@/ui/session-error-screen";
import { SessionLoadingScreen } from "@/ui/session-loading-screen";
import { ToastHost } from "@/ui/toast";

type ToastState = { message: string; tone: "info" | "error" };

/**
 * `/collections/[id]/items/[itemId]` (Story 3.6, CLE-151, D-75): one idea of one
 * published collection. The route owns the session, the read and the toast; the
 * screen only draws the state and the idea. A draft collection, an unpublished idea
 * and an unknown pair are the one `NOT_FOUND` page, so a deep link reveals nothing
 * about drafts (AD-12).
 */
export default function CollectionItemRoute() {
  const auth = useAuth();
  const t = useTranslations("app");
  const common = useTranslations("common");
  const params = useLocalSearchParams<{ id?: string | string[]; itemId?: string | string[] }>();
  const collectionId = paramValue(params.id);
  const itemId = paramValue(params.itemId);

  const [sessionExpired, setSessionExpired] = useState(false);
  const [state, setState] = useState<CollectionItemState>(
    collectionId && itemId ? { status: "loading" } : { status: "missing" },
  );
  const [attempt, setAttempt] = useState(0);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(
    function redirectAnonymous() {
      if (auth.state.status === "anonymous") {
        // The login screen owns the «Сессия закончилась» toast: it outlives this screen.
        const next =
          collectionId && itemId
            ? `/collections/${collectionId}/items/${itemId}`
            : "/collections";
        router.replace({
          pathname: "/login",
          params: sessionExpired ? { next, reason: "session_expired" } : { next },
        });
      }
    },
    [auth.state.status, collectionId, itemId, sessionExpired],
  );

  /** The stored session is dead: clear it and let the guard open login with the reason. */
  async function expireSession() {
    setSessionExpired(true);
    const signedOut = await auth.signOut();
    if (!signedOut.ok) {
      setSessionExpired(false);
      setToast({
        message: signOutErrorMessage(signedOut, t("form.network"), common),
        tone: "error",
      });
    }
  }

  useEffect(
    function loadItem() {
      if (!collectionId || !itemId || auth.state.status !== "ready") return;
      let cancelled = false;

      async function requestItem() {
        if (!collectionId || !itemId) return;
        const result = await fetchCollectionItem(collectionId, itemId);
        if (cancelled) return;

        if (result.ok) {
          setState(
            "access" in result ? { status: "missing" } : { status: "ready", item: result.item },
          );
          return;
        }
        if ("code" in result && result.code === "UNAUTHENTICATED") {
          await expireSession();
          return;
        }
        const network = "network" in result;
        setState({ status: "error", kind: network ? "network" : "generic" });
        setToast({
          message: network
            ? t("form.network")
            : "invalid" in result
              ? common("errors.generic")
              : common(`errors.code.${result.code}`),
          tone: "error",
        });
      }

      void requestItem();
      return function stopLoad() {
        cancelled = true;
      };
      // `auth` is only read on the expired-session branch; re-running the read on
      // every auth context update would refetch the idea for no reason.
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [auth.state.status, collectionId, itemId, attempt],
  );

  function retry() {
    setToast(null);
    setState({ status: "loading" });
    setAttempt((value) => value + 1);
  }

  function dismissToast() {
    setToast(null);
  }

  if (auth.state.status === "error") {
    return <SessionErrorScreen onRetry={auth.retry} />;
  }

  if (auth.state.status !== "ready") {
    return <SessionLoadingScreen />;
  }

  return (
    <>
      <CollectionItemScreen state={state} onRetry={retry} />
      {toast ? (
        <ToastHost message={toast.message} tone={toast.tone} onDismiss={dismissToast} />
      ) : null}
    </>
  );
}

CollectionItemRoute.displayName = "CollectionItemRoute";
