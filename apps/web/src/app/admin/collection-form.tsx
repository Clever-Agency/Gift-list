"use client";

import { useState } from "react";
import { createTranslator } from "next-intl";
import {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  type ActionResult,
  type EditorialCollectionAdminDetail,
  type EditorialCollectionAdminSummary,
  type EditorialItemAdmin,
  type EditorialTranslation,
  type EditorialTranslationInput,
  type TranslationStatus,
} from "@gift-list/contracts";
import { getWebMessages } from "@gift-list/contracts/web-messages";
import {
  Button,
  Choice,
  ChoiceList,
  Close,
  Dialog,
  Heading,
  Switch,
  Text,
  TextField,
  XStack,
  YStack,
} from "@gift-list/ui";
import {
  createCollectionAction,
  createItemAction,
  deleteItemAction,
  publishCollectionAction,
  reorderItemsAction,
  unpublishCollectionAction,
  updateCollectionAction,
  updateItemAction,
} from "@/actions/editorial-admin";
import { translationStateLabel, TranslationBadges } from "./translation-badges";

const messages = getWebMessages(DEFAULT_LOCALE);
const t = createTranslator({ locale: DEFAULT_LOCALE, messages, namespace: "web.admin.collections" });
const tAdmin = createTranslator({ locale: DEFAULT_LOCALE, messages, namespace: "web.admin" });

export type NoticeTone = "success" | "error";

export type CollectionFormProps = {
  open: boolean;
  /** `null` opens the create form; a loaded collection opens the edit form. */
  collection: EditorialCollectionAdminDetail | null;
  onClose: () => void;
  /** The stored collection after every successful write (the row and the form state). */
  onChanged: (collection: EditorialCollectionAdminDetail) => void;
  onNotice: (message: string, tone: NoticeTone) => void;
};

type FieldErrors = Record<string, string | undefined>;

type TranslationDraft = {
  title: string;
  description: string;
};

type TranslationDrafts = Record<string, TranslationDraft>;

type TranslationFieldErrors = Record<string, { title?: string; description?: string } | undefined>;

type ItemDraft = {
  id: string | null;
  linkUrl: string;
  imageUrl: string;
  translations: TranslationDrafts;
};

/** One empty language set: every supported language starts blank. */
function emptyTranslations(): TranslationDrafts {
  const drafts: TranslationDrafts = {};
  SUPPORTED_LOCALES.forEach(function addLocale(locale) {
    drafts[locale] = { title: "", description: "" };
  });
  return drafts;
}

/** Every supported language starts without text in a new collection. */
function missingStates(): TranslationStatus[] {
  return SUPPORTED_LOCALES.map(function missing(locale) {
    return { locale, state: "missing" };
  });
}

/** The stored text of one entity as the form edits it, one draft per language. */
function translationsFrom(rows: readonly EditorialTranslation[]): TranslationDrafts {
  const drafts = emptyTranslations();
  rows.forEach(function fillDraft(row) {
    if ((SUPPORTED_LOCALES as readonly string[]).includes(row.locale)) {
      drafts[row.locale] = { title: row.title, description: row.description ?? "" };
    }
  });
  return drafts;
}

/** The whole language set a save sends, in the order of `SUPPORTED_LOCALES`. */
function translationInputs(drafts: TranslationDrafts): EditorialTranslationInput[] {
  return SUPPORTED_LOCALES.map(function toInput(locale) {
    return {
      locale,
      title: drafts[locale]?.title ?? "",
      description: drafts[locale]?.description ?? "",
    };
  });
}

/** A new idea: no text in any language until the editor types it. */
function emptyItemDraft(): ItemDraft {
  return { id: null, linkUrl: "", imageUrl: "", translations: emptyTranslations() };
}

/** The collection as the form currently holds it, with a replaced publication stamp. */
function withSummary(
  collection: EditorialCollectionAdminDetail,
  summary: EditorialCollectionAdminSummary,
): EditorialCollectionAdminDetail {
  return {
    ...collection,
    title: summary.title,
    description: summary.description,
    coverImageUrl: summary.coverImageUrl,
    itemCount: summary.itemCount,
    publishedAt: summary.publishedAt,
    updatedAt: summary.updatedAt,
    translationStates: summary.translationStates,
  };
}

/** A network failure of a server action is one calm sentence, not a stuck layer. */
async function safely<T>(call: () => Promise<ActionResult<T>>): Promise<ActionResult<T> | null> {
  try {
    return await call();
  } catch {
    return null;
  }
}

/** Moves one idea by `delta`; `null` when the move would leave the list. */
export function moveItem(
  items: readonly EditorialItemAdmin[],
  index: number,
  delta: number,
): EditorialItemAdmin[] | null {
  const target = index + delta;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) return null;
  const next = [...items];
  const moved = next.splice(index, 1)[0];
  if (!moved) return null;
  next.splice(target, 0, moved);
  return next;
}

/** `translations.0.title` / `translations.title` → the language and the field. */
const TRANSLATION_FIELD = /^translations(?:\.(\d+))?\.(title|description)$/;

function localeOfField(field: string): string | null {
  const match = TRANSLATION_FIELD.exec(field);
  if (match === null) return null;
  const index = match[1] === undefined ? 0 : Number(match[1]);
  return SUPPORTED_LOCALES[index] ?? DEFAULT_LOCALE;
}

function translationFieldName(field: string): "title" | "description" | null {
  const match = TRANSLATION_FIELD.exec(field);
  if (match === null) return null;
  return match[2] === "title" ? "title" : "description";
}

/**
 * Story 10.1 / Story 10.3: create/edit a collection, its languages and its ideas
 * in one layer. The fields are `packages/ui` controls; the layer is the shared
 * `Dialog` in its `detail` layout — the closest existing presentation to the
 * right-side sheet of `DESIGN.md` (the package has no side sheet, and a second
 * one would duplicate the layer contract). Esc, a scrim press and the cross
 * close it; focus enters and stays inside.
 *
 * Above the fields sits the language switch of `SUPPORTED_LOCALES` (сейчас
 * `ru`): one language is edited at a time and every language shows its fill —
 * «Переведено», «Нет перевода» or «Устарело». A save sends all languages, so an
 * untouched language keeps its own stamp and the server writes only what
 * changed (AD-31).
 *
 * Every write goes through a server action that checks the ADMIN role again.
 * The server answer replaces the local copy, so the form and the table never
 * guess what was stored. Item order is saved after every move.
 */
export function CollectionForm({
  open,
  collection,
  onClose,
  onChanged,
  onNotice,
}: CollectionFormProps) {
  const [collectionId, setCollectionId] = useState(collection?.id ?? null);
  const [language, setLanguage] = useState<string>(DEFAULT_LOCALE);
  const [translations, setTranslations] = useState<TranslationDrafts>(function initialTranslations() {
    return collection === null ? emptyTranslations() : translationsFrom(collection.translations);
  });
  const [translationStates, setTranslationStates] = useState<TranslationStatus[]>(
    collection?.translationStates ?? missingStates(),
  );
  const [coverImageUrl, setCoverImageUrl] = useState(collection?.coverImageUrl ?? "");
  const [publishedAt, setPublishedAt] = useState(collection?.publishedAt ?? null);
  const [updatedAt, setUpdatedAt] = useState(collection?.updatedAt ?? new Date().toISOString());
  const [items, setItems] = useState<readonly EditorialItemAdmin[]>(collection?.items ?? []);
  const [collectionErrors, setCollectionErrors] = useState<FieldErrors>({});
  const [translationErrors, setTranslationErrors] = useState<TranslationFieldErrors>({});
  const [itemDraft, setItemDraft] = useState<ItemDraft>(emptyItemDraft);
  const [itemErrors, setItemErrors] = useState<FieldErrors>({});
  const [itemTranslationErrors, setItemTranslationErrors] = useState<TranslationFieldErrors>({});
  const [publishError, setPublishError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"collection" | "publish" | "item" | "order" | null>(null);

  const publishEmpty = t("publishEmpty");
  const editingItem = itemDraft.id !== null;
  const editedItem = editingItem
    ? items.find(function isEdited(item) {
        return item.id === itemDraft.id;
      })
    : undefined;
  const itemStates = editedItem?.translationStates ?? [];
  const currentDraft = translations[language] ?? { title: "", description: "" };

  /** The whole detail object the views keep after a partial answer (publication). */
  function currentDetail(): EditorialCollectionAdminDetail {
    const base = translations[DEFAULT_LOCALE] ?? { title: "", description: "" };
    return {
      id: collectionId ?? "",
      title: base.title,
      description: base.description.trim() === "" ? null : base.description,
      coverImageUrl: coverImageUrl.trim() === "" ? null : coverImageUrl,
      itemCount: items.length,
      publishedAt,
      updatedAt,
      translationStates,
      translations: savedTranslations(),
      items: [...items],
    };
  }

  /** The languages a save sends back as stored rows (empty languages are dropped). */
  function savedTranslations(): EditorialTranslation[] {
    return translationInputs(translations)
      .filter(function hasTitle(row) {
        return row.title.trim() !== "";
      })
      .map(function toTranslation(row) {
        return {
          locale: row.locale,
          title: row.title,
          description: row.description ?? null,
          updatedAt,
        };
      });
  }

  function changeTranslation(field: "title" | "description", value: string) {
    setTranslations(function updateDraft(current) {
      const draft = current[language] ?? { title: "", description: "" };
      return { ...current, [language]: { ...draft, [field]: value } };
    });
  }

  function applyCollectionFailure(field: string | undefined) {
    if (field === "coverImageUrl") {
      setCollectionErrors({ coverImageUrl: t("error.url") });
      return;
    }
    if (field === "translations") {
      setCollectionErrors({ translations: t("error.baseTitle", { locale: DEFAULT_LOCALE }) });
      return;
    }

    const locale = field === undefined ? null : localeOfField(field);
    const name = field === undefined ? null : translationFieldName(field);
    if (locale !== null && name !== null) {
      const message = name === "title" ? t("error.title") : t("error.description");
      setTranslationErrors({ [locale]: { [name]: message } });
      return;
    }

    onNotice(t("error.generic"), "error");
  }

  function applyItemFailure(field: string | undefined) {
    if (field === "linkUrl" || field === "imageUrl") {
      setItemErrors({ [field]: t("error.url") });
      return;
    }
    if (field === "translations") {
      setItemErrors({ translations: t("error.baseTitle", { locale: DEFAULT_LOCALE }) });
      return;
    }

    const locale = field === undefined ? null : localeOfField(field);
    const name = field === undefined ? null : translationFieldName(field);
    if (locale !== null && name !== null) {
      const message = name === "title" ? t("error.title") : t("error.description");
      setItemTranslationErrors({ [locale]: { [name]: message } });
      return;
    }

    onNotice(t("error.generic"), "error");
  }

  async function saveCollection() {
    setBusy("collection");
    setCollectionErrors({});
    setTranslationErrors({});

    const input = { coverImageUrl, translations: translationInputs(translations) };
    const result = await safely(function save() {
      return collectionId
        ? updateCollectionAction(collectionId, input)
        : createCollectionAction(input);
    });
    setBusy(null);

    if (result === null) {
      onNotice(t("error.generic"), "error");
      return;
    }

    if (!result.ok) {
      applyCollectionFailure(result.field);
      return;
    }

    const created = collectionId === null;
    setCollectionId(result.data.id);
    setTranslations(translationsFrom(result.data.translations));
    setTranslationStates(result.data.translationStates);
    setCoverImageUrl(result.data.coverImageUrl ?? "");
    setPublishedAt(result.data.publishedAt);
    setUpdatedAt(result.data.updatedAt);
    setItems(result.data.items);
    onChanged(result.data);
    onNotice(created ? t("toast.created") : t("toast.saved"), "success");
  }

  async function togglePublished(next: boolean) {
    if (collectionId === null) {
      onNotice(t("publishNeedSave"), "error");
      return;
    }
    if (next && items.length === 0) {
      setPublishError(publishEmpty);
      onNotice(publishEmpty, "error");
      return;
    }

    setPublishError(null);
    setBusy("publish");
    const result = await safely(function changePublication() {
      return next ? publishCollectionAction(collectionId) : unpublishCollectionAction(collectionId);
    });
    setBusy(null);

    if (result === null) {
      onNotice(t("error.generic"), "error");
      return;
    }

    if (!result.ok) {
      if (result.reason === "COLLECTION_EMPTY") {
        setPublishError(publishEmpty);
        onNotice(publishEmpty, "error");
      } else if (result.reason === "COLLECTION_UNTRANSLATED") {
        const untranslated = t("publishUntranslated");
        setPublishError(untranslated);
        onNotice(untranslated, "error");
      } else {
        onNotice(t("error.generic"), "error");
      }
      return;
    }

    const updated = withSummary(currentDetail(), result.data);
    setPublishedAt(updated.publishedAt);
    setUpdatedAt(updated.updatedAt);
    setTranslationStates(updated.translationStates);
    onChanged(updated);
    onNotice(next ? t("toast.published") : t("toast.unpublished"), "success");
  }

  async function submitItem() {
    if (collectionId === null) {
      onNotice(t("publishNeedSave"), "error");
      return;
    }

    setBusy("item");
    setItemErrors({});
    setItemTranslationErrors({});
    const input = {
      linkUrl: itemDraft.linkUrl,
      imageUrl: itemDraft.imageUrl,
      translations: translationInputs(itemDraft.translations),
    };
    const editingId = itemDraft.id;
    const result = await safely(function saveItem() {
      return editingId
        ? updateItemAction(collectionId, editingId, input)
        : createItemAction(collectionId, input);
    });
    setBusy(null);

    if (result === null) {
      onNotice(t("error.generic"), "error");
      return;
    }

    if (!result.ok) {
      applyItemFailure(result.field);
      return;
    }

    setItems(result.data.items);
    setUpdatedAt(result.data.updatedAt);
    setPublishError(null);
    setItemDraft(emptyItemDraft());
    onChanged(result.data);
    onNotice(editingId ? t("toast.itemSaved") : t("toast.itemAdded"), "success");
  }

  async function removeItem(item: EditorialItemAdmin) {
    if (collectionId === null) return;

    setBusy("item");
    const result = await safely(function remove() {
      return deleteItemAction(collectionId, item.id);
    });
    setBusy(null);

    if (result === null) {
      onNotice(t("error.generic"), "error");
      return;
    }

    if (!result.ok) {
      onNotice(t("error.generic"), "error");
      return;
    }

    setItems(result.data.items);
    setUpdatedAt(result.data.updatedAt);
    setPublishError(null);
    if (itemDraft.id === item.id) setItemDraft(emptyItemDraft());
    onChanged(result.data);
    onNotice(t("toast.itemDeleted"), "success");
  }

  async function move(index: number, delta: number) {
    if (collectionId === null) return;

    const next = moveItem(items, index, delta);
    if (next === null) return;

    const previous = items;
    setItems(next);
    setBusy("order");
    const result = await safely(function reorder() {
      return reorderItemsAction(
        collectionId,
        next.map(function toId(item) {
          return item.id;
        }),
      );
    });
    setBusy(null);

    if (result === null) {
      setItems(previous);
      onNotice(t("error.generic"), "error");
      return;
    }

    if (!result.ok) {
      setItems(previous);
      onNotice(t("error.order"), "error");
      return;
    }

    setItems(result.data.items);
    setUpdatedAt(result.data.updatedAt);
    onChanged(result.data);
    onNotice(t("toast.reordered"), "success");
  }

  function editItem(item: EditorialItemAdmin) {
    setItemErrors({});
    setItemTranslationErrors({});
    setItemDraft({
      id: item.id,
      linkUrl: item.linkUrl ?? "",
      imageUrl: item.imageUrl ?? "",
      translations: translationsFrom(item.translations),
    });
  }

  function cancelItemEdit() {
    setItemErrors({});
    setItemTranslationErrors({});
    setItemDraft(emptyItemDraft());
  }

  function changeItemTranslation(field: "title" | "description", value: string) {
    setItemDraft(function updateDraft(current) {
      const draft = current.translations[language] ?? { title: "", description: "" };
      return {
        ...current,
        translations: { ...current.translations, [language]: { ...draft, [field]: value } },
      };
    });
  }

  return (
    <Dialog
      open={open}
      title={collectionId === null ? t("formCreateTitle") : t("formEditTitle")}
      onClose={onClose}
      closeAction={{ label: tAdmin("close"), icon: <Close size={20} /> }}
      layout="detail"
      testID="admin-collection-form"
      actions={
        <XStack gap="$2" justifyContent="flex-end" flexWrap="wrap">
          <Button variant="ghost" label={t("cancel")} onPress={onClose} />
          <Button label={t("save")} busy={busy === "collection"} onPress={saveCollection} />
        </XStack>
      }
    >
      <YStack gap="$4">
        <YStack gap="$2">
          <ChoiceList variant="row" label={t("languageLabel")} heading={t("languageLabel")}>
            {SUPPORTED_LOCALES.map(function renderLanguage(locale) {
              const state = translationStates.find(function isLocale(status) {
                return status.locale === locale;
              });
              return (
                <Choice
                  key={locale}
                  variant="row"
                  label={locale.toUpperCase()}
                  hint={state === undefined ? undefined : translationStateLabel(state.state)}
                  selected={language === locale}
                  onPress={function choose() {
                    setLanguage(locale);
                  }}
                />
              );
            })}
          </ChoiceList>
          {collectionErrors.translations ? (
            <Text kind="caption" tone="destructive" role="alert">
              {collectionErrors.translations}
            </Text>
          ) : null}
        </YStack>

        <YStack gap="$3">
          <TextField
            label={t("fieldTitleFor", { locale: language })}
            value={currentDraft.title}
            onChangeText={function setTitle(value) {
              changeTranslation("title", value);
            }}
            required={language === DEFAULT_LOCALE}
            error={translationErrors[language]?.title}
          />
          <TextField
            label={t("fieldDescriptionFor", { locale: language })}
            value={currentDraft.description}
            onChangeText={function setDescription(value) {
              changeTranslation("description", value);
            }}
            multiline
            rows={4}
            error={translationErrors[language]?.description}
          />
          <TextField
            label={t("fieldCover")}
            value={coverImageUrl}
            onChangeText={setCoverImageUrl}
            error={collectionErrors.coverImageUrl}
          />
        </YStack>

        <YStack gap="$3">
          <Heading level={3}>{t("itemsHeading")}</Heading>
          {items.length === 0 ? (
            <Text tone="muted">{t("itemsEmpty")}</Text>
          ) : (
            <YStack gap="$2">
              {items.map(function renderItem(item, index) {
                return (
                  <XStack
                    key={item.id}
                    gap="$2"
                    alignItems="center"
                    flexWrap="wrap"
                    paddingVertical="$2"
                    borderTopWidth={1}
                    borderColor="$border"
                  >
                    <Text kind="body-strong" flex={1} minWidth={120}>
                      {item.title}
                    </Text>
                    <Button
                      variant="outline"
                      label={t("itemUp")}
                      ariaLabel={t("itemUpLabel", { title: item.title })}
                      disabled={index === 0 || busy === "order"}
                      onPress={function moveUp() {
                        void move(index, -1);
                      }}
                    />
                    <Button
                      variant="outline"
                      label={t("itemDown")}
                      ariaLabel={t("itemDownLabel", { title: item.title })}
                      disabled={index === items.length - 1 || busy === "order"}
                      onPress={function moveDown() {
                        void move(index, 1);
                      }}
                    />
                    <Button
                      variant="ghost"
                      label={t("itemEdit")}
                      ariaLabel={t("itemEditLabel", { title: item.title })}
                      onPress={function startEdit() {
                        editItem(item);
                      }}
                    />
                    <Button
                      variant="ghost"
                      label={t("itemDelete")}
                      ariaLabel={t("itemDeleteLabel", { title: item.title })}
                      onPress={function remove() {
                        void removeItem(item);
                      }}
                    />
                  </XStack>
                );
              })}
            </YStack>
          )}

          {collectionId === null ? (
            <Text tone="muted">{t("publishNeedSave")}</Text>
          ) : (
            <YStack gap="$2">
              <Heading level={4}>{editingItem ? t("itemEdit") : t("itemAdd")}</Heading>
              {editingItem && itemStates.length > 0 ? (
                <YStack gap="$1">
                  <Text kind="caption" tone="muted">
                    {t("itemStatesLabel")}
                  </Text>
                  <TranslationBadges states={itemStates} />
                </YStack>
              ) : null}
              {itemErrors.translations ? (
                <Text kind="caption" tone="destructive" role="alert">
                  {itemErrors.translations}
                </Text>
              ) : null}
              <TextField
                label={t("itemFieldTitleFor", { locale: language })}
                value={itemDraft.translations[language]?.title ?? ""}
                onChangeText={function setItemTitle(value) {
                  changeItemTranslation("title", value);
                }}
                required={language === DEFAULT_LOCALE}
                error={itemTranslationErrors[language]?.title}
              />
              <TextField
                label={t("itemFieldDescriptionFor", { locale: language })}
                value={itemDraft.translations[language]?.description ?? ""}
                onChangeText={function setItemDescription(value) {
                  changeItemTranslation("description", value);
                }}
                multiline
                rows={3}
                error={itemTranslationErrors[language]?.description}
              />
              <TextField
                label={t("itemFieldLink")}
                value={itemDraft.linkUrl}
                onChangeText={function setItemLink(value) {
                  setItemDraft({ ...itemDraft, linkUrl: value });
                }}
                hint={t("linkHint")}
                error={itemErrors.linkUrl}
              />
              <TextField
                label={t("itemFieldImage")}
                value={itemDraft.imageUrl}
                onChangeText={function setItemImage(value) {
                  setItemDraft({ ...itemDraft, imageUrl: value });
                }}
                error={itemErrors.imageUrl}
              />
              <XStack gap="$2" flexWrap="wrap">
                <Button
                  variant="secondary"
                  label={editingItem ? t("itemSave") : t("itemAdd")}
                  busy={busy === "item"}
                  onPress={function saveItem() {
                    void submitItem();
                  }}
                />
                {editingItem ? (
                  <Button variant="ghost" label={t("itemCancel")} onPress={cancelItemEdit} />
                ) : null}
              </XStack>
            </YStack>
          )}
        </YStack>

        <YStack gap="$1">
          <Switch
            label={t("publishLabel")}
            hint={collectionId === null ? t("publishNeedSave") : t("publishHint")}
            checked={publishedAt !== null}
            disabled={collectionId === null || busy === "publish"}
            onChange={function changePublished(next) {
              void togglePublished(next);
            }}
            testID="admin-publish-switch"
          />
          {publishError ? (
            <Text kind="caption" tone="destructive" role="alert">
              {publishError}
            </Text>
          ) : null}
        </YStack>
      </YStack>
    </Dialog>
  );
}

CollectionForm.displayName = "CollectionForm";
