import {
  GIFT_TAG_TEXT_MAX,
  GIFT_TAGS_MAX,
  type GiftInputDraft,
} from "@gift-list/contracts";
import { Column, Heading, PageContainer, PageScroll, SafeArea, Screen, Text, YStack } from "@gift-list/ui";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl";
import { fetchCollectionItem } from "@/api/collections";
import { createGift } from "@/api/my-gifts";
import { fetchViewerGift } from "@/api/viewer-gift";
import { getBrandName } from "@/config/env";
import { useAuth } from "@/session/auth-context";
import { mutationErrorMessage, signOutErrorMessage } from "@/session/form-issue";
import { paramValue } from "@/session/return-path";
import { useDiscardGuard } from "@/session/use-discard-guard";
import { ConfirmDialog } from "@/ui/confirm-dialog";
import {
  GiftForm,
  type GiftFormHandle,
  type GiftFormServerError,
  type GiftFormValues,
} from "@/ui/gift-form";
import { giftTagInputs } from "@/ui/gift-form-tags";
import {
  giftFormPrefill,
  newGiftSourcePath,
  parseGiftFormSource,
} from "@/ui/gift-form-source";
import { SessionErrorScreen } from "@/ui/session-error-screen";
import { SessionLoadingScreen } from "@/ui/session-loading-screen";
import { SiteFooter } from "@/ui/site-footer";
import { ToastHost } from "@/ui/toast";
import { useTagCatalog } from "@/ui/use-tag-catalog";

/**
 * The prefill read of `?from=`: no source, the request in flight, the values to
 * open the form with, or a source that is gone (the form opens empty).
 */
type GiftSourceState =
  | { status: "none" }
  | { status: "loading" }
  | {
      status: "ready";
      initialValues: Partial<GiftFormValues>;
      tagsTrimmed: boolean;
    }
  | { status: "unavailable" };

/**
 * «Новое желание» (Story 2.2): the create screen behind `/gifts/new`. The form owns
 * the fields and the client rules; this screen only maps its values onto the
 * contract's create draft (`GiftInputDraft`, AD-12), keeps the request state and
 * reports the outcome.
 *
 * `EXPERIENCE.md` → State Patterns: an expired session leaves for login with the
 * return path and the «Сессия закончилась» reason (the login screen owns that toast);
 * a network failure never loses the draft, so the form stays exactly as it was and
 * only a toast reports it.
 *
 * A successful save leaves for the owner's wishlist `/u/{nick}` with
 * `?toast=gift_created`: this screen unmounts on the way back, so a toast set here
 * would never be seen (the same hand-over as the login screen's `?reason=`).
 *
 * «Отмена» leaves immediately on a clean form and asks «Сохранить изменения?»
 * once the draft differs from what the screen opened with (`EXPERIENCE.md` →
 * Esc / scrim / системное «назад»). The same step offers «Сохранить», which runs
 * the form's own submit, and «Не сохранять», which leaves at once; the cross,
 * Esc and the scrim return to the form. The system back is caught by
 * `useDiscardGuard` and asks the same question. A save never asks: it leaves
 * through the list's toast param.
 *
 * Story 3.6 / D-75: `?from=` opens the form prefilled from a heart — an idea of
 * a collection (`from=collection-item:<id>` + `collectionId`) or a wish
 * (`from=gift:<id>`). The source is read through the same API the viewer already
 * sees and the values are handed to the form once, before it mounts. A source
 * that vanished, a draft or a broken link opens the form empty with a muted line
 * saying the prefill failed (`EXPERIENCE.md` → Flow 19); extra tags are dropped
 * with a visible hint.
 */
export default function NewGiftScreen() {
  const t = useTranslations("app");
  const giftForm = useTranslations("app.giftForm");
  const common = useTranslations("common");
  const brand = getBrandName();
  const auth = useAuth();
  const params = useLocalSearchParams<{
    from?: string | string[];
    collectionId?: string | string[];
    listToken?: string | string[];
  }>();
  // The heart builds both values; a direct link without `collectionId` is not a source.
  const from = paramValue(params.from);
  const sourceCollectionId = paramValue(params.collectionId);
  // A wish of a public link list is readable only with the link token, so the
  // prefill read and the return path keep it (D-75).
  const sourceListToken = paramValue(params.listToken);

  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<GiftFormServerError | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  // The prefill is read once, before the form mounts: `GiftForm` takes
  // `initialValues` only on its first render.
  const [prefill, setPrefill] = useState<GiftSourceState>(function initialPrefill() {
    return parseGiftFormSource(from) ? { status: "loading" } : { status: "none" };
  });
  // `GiftForm` reports only flips, so this mirrors «черновик отличается от исходного».
  const [dirty, setDirty] = useState(false);
  // «Сохранить изменения?» is shown before a dirty draft is thrown away.
  const [discardOpen, setDiscardOpen] = useState(false);
  // Bumped when the dialog's «Сохранить» asks the form to run its own submit.
  const [submitRequest, setSubmitRequest] = useState(0);
  // The disabled button follows a state update, which flushes after the handler:
  // a second tap in the same frame must not send a second POST.
  const inFlight = useRef(false);
  // The form's «Отмена» opened the question, so focus goes back to it afterwards.
  const formRef = useRef<GiftFormHandle>(null);
  // System back (Android hardware key, swipe) asks before a dirty draft is lost.
  // Our own ways out open the guard's synchronous bypass instead of touching this.
  const guard = useDiscardGuard(dirty && !submitting, openDiscard);
  // Story 2.5: the fixed catalogue is independent of the draft: a failed or
  // empty fetch never clears what the owner already chose.
  const tagCatalog = useTagCatalog();

  useEffect(function redirectAnonymous() {
    if (auth.state.status === "anonymous") {
      router.replace({
        pathname: "/login",
        params: sessionExpired
          ? {
              next: newGiftSourcePath(from, sourceCollectionId, sourceListToken),
              reason: "session_expired",
            }
          : { next: newGiftSourcePath(from, sourceCollectionId, sourceListToken) },
      });
    }
  }, [auth.state.status, sessionExpired, from, sourceCollectionId, sourceListToken]);

  // The source is read only once the session is ready: the API needs the cookie,
  // and the login screen brings the same `?from=` back after a redirect.
  useEffect(function loadGiftSource() {
    if (auth.state.status !== "ready") return;
    const source = parseGiftFormSource(from);
    if (!source) return;
    const { kind, id } = source;

    let active = true;
    async function load() {
      const result =
        kind === "gift"
          ? await fetchViewerGift(id, sourceListToken)
          : sourceCollectionId
            ? await fetchCollectionItem(sourceCollectionId, id)
            : null;
      if (!active) return;
      if (result === null || !result.ok) {
        // Flow 19: unavailable means an empty form, never an error on the way in.
        setPrefill({ status: "unavailable" });
        return;
      }
      if ("gift" in result) {
        setPrefill({ status: "ready", ...giftFormPrefill(result.gift) });
        return;
      }
      if ("item" in result) {
        setPrefill({ status: "ready", ...giftFormPrefill(result.item) });
        return;
      }
      // A 404 (`access: "not_found"`) is not a source either.
      setPrefill({ status: "unavailable" });
    }
    void load();
    return function cancelGiftSource() {
      active = false;
    };
  }, [auth.state.status, from, sourceCollectionId, sourceListToken]);

  if (auth.state.status === "error") {
    return <SessionErrorScreen size="form" onRetry={auth.retry} />;
  }

  if (auth.state.status !== "ready") return <SessionLoadingScreen size="form" />;

  /** The owner's nick of the ready session: every exit of the form leads to `/u/{nick}`. */
  const ownNick = auth.state.user.nick;

  /**
   * П4.3 (D-70): `/` is the home showroom now, so the saved wish, its «Добавлено в
   * вишлист» notice and the way out lead to the owner's wishlist `/u/{nick}` — the
   * list that handed the «+» card over. The notice travels in `?toast=` because this
   * screen unmounts on the way back.
   */
  function leaveForWishlist(toast?: "gift_created") {
    router.dismissTo({
      pathname: "/u/[nick]",
      params: toast === undefined ? { nick: ownNick } : { nick: ownNick, toast },
    });
  }

  async function save(values: GiftFormValues) {
    if (inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    // The screen owns the prop: the next submit drops the previous server error.
    setServerError(null);

    const result = await createGift(toGiftInput(values));
    inFlight.current = false;
    setSubmitting(false);

    if (result.ok) {
      // `dismissTo` pops back to the wishlist without leaving a duplicate behind,
      // and replaces this screen when a direct link left nothing to pop. The list
      // shows the confirmation from the param and refetches on focus. The saved
      // draft is gone with the request, so this exit must never be met with the
      // question.
      guard.allowNextLeave();
      leaveForWishlist("gift_created");
      return;
    }
    if ("network" in result) {
      setToast(t("form.network"));
      return;
    }
    if ("invalid" in result) {
      setToast(common("errors.generic"));
      return;
    }
    if (result.code === "UNAUTHENTICATED") {
      // Same as «Мой вишлист»: clear the dead session and let the guard above open
      // login with the reason and a return to this screen. Login owns the way out,
      // so the draft guard must not ask about a draft that is already gone.
      guard.allowNextLeave();
      setSessionExpired(true);
      const signedOut = await auth.signOut();
      // A failed sign-out leaves the screen mounted and reports the error.
      if (!signedOut.ok) {
        // No hand-over happened: guard the still mounted form again.
        guard.revokeLeave();
        setSessionExpired(false);
        setToast(signOutErrorMessage(signedOut, t("form.network"), common));
      }
      return;
    }
    if (result.code === "VALIDATION") {
      if (result.reason === "PAYLOAD_TOO_LARGE") {
        // Not a field problem: the body is over the transport budget, and the
        // catalog reason says so instead of the form's generic sentence.
        setToast(mutationErrorMessage(result, common));
        return;
      }
      // `GiftForm` shows the error under the field; phrase stays in the catalog.
      // D-83: a deleted custom text carries its own reason and sentence.
      setServerError({ field: result.field, reason: result.reason });
      return;
    }
    setToast(common("errors.generic"));
  }

  function submit(values: GiftFormValues) {
    void save(values);
  }

  /** Leaves the form: back when something is behind, the owner's wishlist otherwise. */
  function leave() {
    // The user accepted the loss (or lost nothing): the guard lets this exit pass.
    guard.allowNextLeave();
    if (router.canGoBack()) {
      router.back();
      return;
    }
    leaveForWishlist();
  }

  /** System back asked to leave a dirty draft: the question opens. */
  function openDiscard() {
    setDiscardOpen(true);
  }

  function cancel() {
    // A clean form loses nothing: no dialog (EXPERIENCE → Esc / scrim / «назад»).
    if (!dirty) {
      leave();
      return;
    }
    openDiscard();
  }

  /** «Сохранить»: the form's own submit runs; a successful save leaves by itself. */
  function saveDiscard() {
    setDiscardOpen(false);
    // The blocked system-back action must not replay on top of the save.
    guard.cancel();
    setSubmitRequest((value) => value + 1);
  }

  /** «Не сохранять»: the draft goes and the way out the user asked for is repeated. */
  function leaveDiscard() {
    setDiscardOpen(false);
    // A system back repeats its own action; the form's «Отмена» opened the step without one.
    if (!guard.proceed()) leave();
  }

  /** Cross, Esc, scrim and Android back: back to the form, draft kept. */
  function closeDiscard() {
    setDiscardOpen(false);
    guard.cancel();
  }

  function dismissToast() {
    setToast(null);
  }

  /** The layer has left the tree: the form's «Отмена» gets focus back. */
  function restoreFormFocus() {
    formRef.current?.focusCancel();
  }

  return (
    <Screen starfieldIntensity="subtle">
      <SafeArea>
        <Stack.Screen options={{ title: giftForm("pageTitle.create", { brand }) }} />
        {/* A form reads best narrow: `DESIGN.md` → Layout → max-form. The gutter is
            the Tamagui media clause, so the browser turns it into a CSS media
            query: no card grid here, the window width is never read in JS. */}
        <PageScroll testID="gift-new-page" keyboardShouldPersistTaps="handled">
          <PageContainer>
            <Column
              size="form"
              flexGrow={1}
              paddingHorizontal="$page-gutter medium:$page-gutter-lg"
              paddingTop="$page-gutter"
              gap="$2"
            >
              <Text kind="display-sm" tone="primary" textAlign="center">
                {common("brandName", { brand })}
              </Text>
              <Heading level={1}>{giftForm("title.create")}</Heading>
              <YStack
                flexGrow={1}
                paddingTop="$2"
                paddingBottom="$section-gap"
              >
                {prefill.status === "loading" ? (
                  // The form is not mounted yet: it reads `initialValues` once.
                  <Text kind="body" tone="muted" testID="gift-source-loading">
                    {giftForm("sourceLoading")}
                  </Text>
                ) : (
                  <YStack flexGrow={1} gap="$2">
                    {prefill.status === "unavailable" ? (
                      // Flow 19: the source is gone or unreadable. The form still
                      // opens empty, but says why it is not prefilled — a silent
                      // empty form reads as a broken heart.
                      <Text
                        kind="body-sm"
                        tone="muted"
                        testID="gift-source-unavailable"
                      >
                        {giftForm("sourceUnavailable")}
                      </Text>
                    ) : null}
                    {prefill.status === "ready" && prefill.tagsTrimmed ? (
                      // D-75 / rule 8: the source had more tags than a wish may hold.
                      <Text
                        kind="body-sm"
                        tone="muted"
                        testID="gift-source-tags-trimmed"
                      >
                        {giftForm("sourceTagsTrimmed", {
                          max: GIFT_TAGS_MAX,
                          length: GIFT_TAG_TEXT_MAX,
                        })}
                      </Text>
                    ) : null}
                    {/* A new source remounts the form, so its prefill is read again. */}
                    <GiftForm
                      key={`${from ?? "new"}/${sourceListToken ?? ""}`}
                      ref={formRef}
                      initialValues={
                        prefill.status === "ready" ? prefill.initialValues : undefined
                      }
                      submitting={submitting}
                      onSubmit={submit}
                      submitLabel={giftForm("action.create")}
                      serverError={serverError}
                      submitRequest={submitRequest}
                      onDirtyChange={setDirty}
                      onCancel={cancel}
                      tagCatalog={tagCatalog.state}
                      onRetryTagCatalog={tagCatalog.retry}
                    />
                  </YStack>
                )}
              </YStack>
              <SiteFooter />
            </Column>
          </PageContainer>
        </PageScroll>
        {toast ? <ToastHost message={toast} onDismiss={dismissToast} /> : null}
        <ConfirmDialog
          variant="discard"
          visible={discardOpen}
          title={giftForm("discard.title")}
          confirmLabel={giftForm("discard.confirm")}
          declineLabel={giftForm("discard.decline")}
          closeLabel={t("toast.close")}
          busy={submitting}
          onConfirm={saveDiscard}
          onDecline={leaveDiscard}
          onClose={closeDiscard}
          onClosed={restoreFormFocus}
        />
      </SafeArea>
    </Screen>
  );
}

NewGiftScreen.displayName = "NewGiftScreen";

/**
 * `GiftFormValues` names the link `link`; the API body names it `linkUrl` (AD-12).
 * The form seeds `quantity` from the contract's `DEFAULT_QUANTITY` and sends the
 * selected value, so this screen holds no `SINGLE` literal of its own.
 *
 * Story 2.5: an empty tag set is not sent at all — the create contract defaults
 * it to `[]`, and a body without the key cannot clear anything on create.
 */
function toGiftInput(values: GiftFormValues): GiftInputDraft {
  return {
    title: values.title,
    description: values.description,
    priceAmount: values.priceAmount,
    priceCurrency: values.priceCurrency,
    linkUrl: values.link,
    visibility: values.visibility,
    quantity: values.quantity,
    expiresOn: values.expiresOn,
    ...(values.tags.length > 0 ? { tags: giftTagInputs(values.tags) } : {}),
  };
}
