import { router } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslations } from "use-intl";
import { fetchCollection, fetchCollections } from "@/api/collections";
import { useAuth } from "@/session/auth-context";
import { signOutErrorMessage } from "@/session/form-issue";
import { HOME_IDEA_COLLECTIONS, homeIdeas } from "@/ui/home-feed";
import { HomeScreen, type HomeState } from "@/ui/home-screen";
import { SessionErrorScreen } from "@/ui/session-error-screen";
import { SessionLoadingScreen } from "@/ui/session-loading-screen";
import { ToastHost } from "@/ui/toast";

type ToastState = { message: string; tone: "info" | "error" };

/**
 * «Главная» `/` (D-70, CLE-152, П4.3): the session gate and the two reads of the
 * showroom. The route owns the request, the session and the toast; the page itself
 * is `HomeScreen`.
 *
 * The collections answer decides the whole page: its failure is the error state
 * with «Повторить». The idea feed then reads the details of the first
 * {@link HOME_IDEA_COLLECTIONS} published collections — the list is already newest
 * publication first, so these are the newest ones. A failed or unpublished detail
 * is skipped: the catalogue cards still stand, only the idea feed gets shorter.
 * An anonymous visitor leaves for login with a return here, like every root screen.
 */
export default function HomeRoute() {
  const auth = useAuth();
  const t = useTranslations("app");
  const common = useTranslations("common");
  const [sessionExpired, setSessionExpired] = useState(false);
  const [state, setState] = useState<HomeState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(
    function redirectAnonymous() {
      if (auth.state.status === "anonymous") {
        // The login screen owns the «Сессия закончилась» toast: it outlives this screen.
        router.replace({
          pathname: "/login",
          params: sessionExpired
            ? { next: "/", reason: "session_expired" }
            : { next: "/" },
        });
      }
    },
    [auth.state.status, sessionExpired],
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
    function loadHome() {
      if (auth.state.status !== "ready") return;
      let cancelled = false;

      async function requestHome() {
        const result = await fetchCollections();
        if (cancelled) return;

        if (!result.ok) {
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
          return;
        }

        const sources = result.collections.slice(0, HOME_IDEA_COLLECTIONS);
        const details = await Promise.all(
          sources.map(function readCollection(source) {
            return fetchCollection(source.id);
          }),
        );
        if (cancelled) return;

        // A draft, a future publication and a missing collection are the same
        // `not_found` here: the feed simply gets fewer cards, the page stays whole.
        const read = details.flatMap(function visibleCollection(detail) {
          return detail.ok && "collection" in detail ? [detail.collection] : [];
        });
        setState({
          status: "ready",
          collections: result.collections,
          ideas: homeIdeas(read),
        });
      }

      void requestHome();
      return function stopLoad() {
        cancelled = true;
      };
      // `auth` is only read on the expired-session branch; re-running the read on
      // every auth context update would refetch the page for no reason.
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [auth.state.status, attempt],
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

  // A required name is normally present; a legacy row without one greets by nick
  // instead of showing an empty «Привет, ».
  const userName = auth.state.user.name.trim() === "" ? auth.state.user.nick : auth.state.user.name;

  return (
    <>
      <HomeScreen state={state} userName={userName} onRetry={retry} />
      {toast ? (
        <ToastHost message={toast.message} tone={toast.tone} onDismiss={dismissToast} />
      ) : null}
    </>
  );
}

HomeRoute.displayName = "HomeRoute";
