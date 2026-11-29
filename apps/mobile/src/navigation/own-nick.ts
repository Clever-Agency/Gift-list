import { useAuth } from "@/session/auth-context";

/**
 * The nick of the signed-in person, or `undefined` while the session is loading or
 * failed. «Мой вишлист» is the address `/u/{ник}` (D-69), so the navigation needs
 * the nick to build and to recognise its own address; an anonymous or broken
 * session has none, and the item falls back to «Главная» (`navHref`).
 */
export function useOwnNick(): string | undefined {
  const auth = useAuth();
  return auth.state.status === "ready" ? auth.state.user.nick : undefined;
}
