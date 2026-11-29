import { Button, focusField, Text } from "@gift-list/ui";
import { loginBodySchema, safeNextPath } from "@gift-list/contracts";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import type { TextInputInstance } from "react-native";
import { useTranslations } from "use-intl";
import { apiRequest } from "@/api/client";
import { getBrandName } from "@/config/env";
import { useAuth } from "@/session/auth-context";
import { rememberAuthEmail } from "@/session/auth-navigation";
import {
  firstZodField,
  formIssue,
  issueFromError,
  loginPasswordFieldIssue,
  type FormIssue,
} from "@/session/form-issue";
import { paramValue, returnPath } from "@/session/return-path";
import { useCarriedAuthEmail } from "@/session/use-carried-auth-email";
import { AnonymousScreen } from "@/ui/anonymous-screen";
import { NavLink } from "@/ui/nav-link";
import { PasswordField, TextField } from "@/ui/text-field";
import { ToastHost } from "@/ui/toast";
import type { Me } from "@gift-list/contracts";

export default function LoginScreen() {
  const t = useTranslations("app");
  const common = useTranslations("common");
  const brand = getBrandName();
  const params = useLocalSearchParams<{ next?: string; reason?: string }>();
  const next = returnPath(params.next);
  const auth = useAuth();
  const [email, setEmail] = useCarriedAuthEmail("/login");
  const [password, setPassword] = useState("");
  const [issue, setIssue] = useState<FormIssue | null>(null);
  const [pending, setPending] = useState(false);
  // UI5: submit moves focus to the invalid field and scrolls it into view.
  const emailRef = useRef<TextInputInstance | null>(null);
  const passwordRef = useRef<TextInputInstance | null>(null);
  // The my-wishlist screen signs out on an expired session and hands the notice over
  // in `?reason=`, so it is still on screen after that screen unmounts. «Настройки»
  // hands over the same way once the account is deleted (Story 6.3).
  const reason = paramValue(params.reason);
  const [toast, setToast] = useState<string | null>(
    reason === "session_expired"
      ? t("session.expired")
      : reason === "account_deleted"
        ? t("session.accountDeleted")
        : null,
  );

  function change(field: string, setValue: (value: string) => void) {
    return function handleFieldChange(value: string) {
      setValue(value);
      setIssue((current) => (current?.field === field ? null : current));
    };
  }

  /** UI5: the field of the current issue takes focus. */
  function focusIssueField(field: string | undefined) {
    if (field === "email") focusField(emailRef.current);
    else if (field === "password") focusField(passwordRef.current);
  }

  useEffect(function redirectWhenReady() {
    if (auth.state.status === "ready") router.replace(next as "/");
  }, [auth.state.status, next]);

  async function submit() {
    setIssue(null);
    const parsed = loginBodySchema.safeParse({ email, password, next });
    if (!parsed.success) {
      const field = firstZodField(parsed.error.issues[0]?.path);
      // The stored lower bound is 1, so only an over-long password has a
      // sentence of its own; a short one keeps the screen's generic text.
      const nextIssue =
        field === "password"
          ? loginPasswordFieldIssue(password, t, common)
          : issueFromError(
              {
                ok: false,
                code: "VALIDATION",
                message: "Invalid input",
                ...(field ? { field } : {}),
              },
              t,
              common,
              "login",
            );
      setIssue(nextIssue);
      focusIssueField(field);
      return;
    }
    setPending(true);
    const sessionRevision = auth.getSessionRevision();
    const result = await apiRequest<{ user: Me; next: string }>("/api/v1/session", {
      method: "POST",
      body: parsed.data,
    });
    setPending(false);
    if (!result.ok) {
      const issue = formIssue(result, t, common, "login");
      const nextIssue =
        issue.field === "password" ? loginPasswordFieldIssue(password, t, common) : issue;
      setIssue(nextIssue);
      focusIssueField(nextIssue.field);
      return;
    }
    auth.setUser(result.data.user, sessionRevision);
    router.replace(safeNextPath(result.data.next) as "/");
  }

  function handleSubmit() {
    void submit();
  }

  function dismissToast() {
    setToast(null);
  }

  function fieldError(name: string) {
    return issue?.field === name ? issue.text : undefined;
  }

  function rememberEmailForForgot() {
    rememberAuthEmail("/forgot", email);
  }

  function rememberEmailForRegister() {
    rememberAuthEmail("/register", email);
  }

  const nextParams = next !== "/" ? { next } : {};
  const registerHref = { pathname: "/register" as const, params: nextParams };
  const forgotHref = { pathname: "/forgot" as const, params: nextParams };

  function reserveTitleFromNext(path: string): string | null {
    const query = path.split("?")[1];
    if (!query) return null;
    const title = new URLSearchParams(query).get("title");
    return title && title.trim() !== "" ? title : null;
  }

  const reserveTitle = next !== "/" ? reserveTitleFromNext(next) : null;

  return (
    <>
      <Stack.Screen options={{ title: t("login.pageTitle", { brand }) }} />
      <AnonymousScreen title={t("login.title")}>
        {reserveTitle ? (
          <Text kind="body">{t("login.forReserve", { title: reserveTitle })}</Text>
        ) : null}
        {issue && !issue.field ? (
          <Text role="alert">
            {issue.text}
          </Text>
        ) : null}
        <TextField
          inputRef={emailRef}
          label={t("form.email")}
          required
          value={email}
          onChangeText={change("email", setEmail)}
          error={fieldError("email")}
          input={{
            autoCapitalize: "none",
            autoComplete: "username",
            autoCorrect: false,
            inputMode: "email",
            keyboardType: "email-address",
            textContentType: "username",
          }}
        />
        <PasswordField
          inputRef={passwordRef}
          label={t("form.password")}
          required
          value={password}
          onChangeText={change("password", setPassword)}
          error={fieldError("password")}
          showLabel={t("form.showPassword")}
          input={{
            autoCapitalize: "none",
            autoComplete: "current-password",
            autoCorrect: false,
            textContentType: "password",
            onSubmitEditing: handleSubmit,
          }}
        />
        <Button label={t("form.submitLogin")} onPress={handleSubmit} busy={pending} />
        <NavLink href={forgotHref} onPress={rememberEmailForForgot}>
          {t("login.forgot")}
        </NavLink>
        <NavLink href={registerHref} onPress={rememberEmailForRegister}>
          {t("login.toRegister")}
        </NavLink>
      </AnonymousScreen>
      {toast ? <ToastHost message={toast} onDismiss={dismissToast} /> : null}
    </>
  );
}

LoginScreen.displayName = "LoginScreen";
