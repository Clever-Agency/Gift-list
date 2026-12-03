"use client";

import { useState } from "react";
import { createTranslator } from "next-intl";
import {
  DEFAULT_LOCALE,
  type ActionResult,
  type CustomTagQueueItem,
  type TagCatalogItem,
} from "@gift-list/contracts";
import { getWebMessages } from "@gift-list/contracts/web-messages";
import {
  Button,
  Column,
  Dialog,
  EmptyState,
  Heading,
  Text,
  Toast,
  XStack,
  YStack,
} from "@gift-list/ui";
import { deleteTagAction, rejectCustomTagAction } from "@/actions/custom-tag-admin";
import { ApproveTagForm, type NoticeTone } from "./approve-tag-form";
import styles from "../admin.module.css";

const messages = getWebMessages(DEFAULT_LOCALE);
const t = createTranslator({ locale: DEFAULT_LOCALE, messages, namespace: "web.admin.tags" });
const tAdmin = createTranslator({ locale: DEFAULT_LOCALE, messages, namespace: "web.admin" });

export type TagsViewProps = {
  /** Undecided custom texts, most used first; no owners and no SECRET wishes (AD-22). */
  queue: readonly CustomTagQueueItem[];
  /** The catalog tags an existing-tag approval can point at. */
  tags: readonly TagCatalogItem[];
};

type Notice = {
  message: string;
  tone: NoticeTone;
};

/** The two tags the screen can delete (Story 10.4, D-83). */
type PendingDelete =
  | { readonly kind: "text"; readonly row: CustomTagQueueItem }
  | { readonly kind: "catalog"; readonly tag: TagCatalogItem };

/** A network failure of a server action is one calm sentence, not a stuck button. */
async function safely<T>(call: () => Promise<ActionResult<T>>): Promise<ActionResult<T> | null> {
  try {
    return await call();
  } catch {
    return null;
  }
}

/**
 * Story 10.2 / `DESIGN.md` → `/admin`: the moderation queue of custom tag texts.
 * The table is a real `<table>` with a visually hidden `<caption>` and
 * `<th scope="col">` («Текст», «Использований», «Действия»); below 1024 px it
 * scrolls inside its own box. A row carries only the example spelling, the number
 * of wishes and the two decisions — never an author or a wish (AD-22).
 *
 * «Одобрить» opens the approve layer; «Отклонить» asks in a destructive
 * confirmation. Both answers refresh the server page and drop the line locally;
 * the result is a `role="status"` toast.
 *
 * Story 10.4 / D-83: below the queue is the catalog table. «Удалить» in either
 * table asks «Отменить нельзя», then removes a queue text from every wish and
 * blocks it on input, or removes a catalog tag from every wish and the catalog.
 * The result drops the row locally and is a toast; owners are never notified.
 */
export function TagsView({ queue, tags }: TagsViewProps) {
  const [rows, setRows] = useState<readonly CustomTagQueueItem[]>(queue);
  // Deleted catalog rows are hidden by id, so a tag created by an approval comes
  // back with the refreshed props without a full page reload.
  const [removedCatalog, setRemovedCatalog] = useState<ReadonlySet<string>>(function empty() {
    return new Set();
  });
  const catalogRows = tags.filter(function isPresent(tag) {
    return !removedCatalog.has(tag.id);
  });
  const [approving, setApproving] = useState<CustomTagQueueItem | null>(null);
  const [pendingReject, setPendingReject] = useState<CustomTagQueueItem | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  function showNotice(message: string, tone: NoticeTone) {
    setNotice({ message, tone });
  }

  function removeRow(normalizedText: string) {
    setRows(function withoutRow(current) {
      return current.filter(function isOther(row) {
        return row.normalizedText !== normalizedText;
      });
    });
  }

  function handleApproved(normalizedText: string) {
    removeRow(normalizedText);
    setApproving(null);
    showNotice(t("toast.approved"), "success");
  }

  async function confirmReject() {
    if (pendingReject === null) return;

    const target = pendingReject;
    setRejecting(true);
    const result = await safely(function reject() {
      return rejectCustomTagAction({ normalizedText: target.normalizedText });
    });
    setRejecting(false);

    if (result === null) {
      showNotice(t("error.generic"), "error");
      return;
    }
    if (!result.ok) {
      showNotice(
        result.reason === "CUSTOM_TAG_DECIDED" ? t("error.decided") : t("error.generic"),
        "error",
      );
      return;
    }

    removeRow(target.normalizedText);
    setPendingReject(null);
    showNotice(t("toast.rejected"), "success");
  }

  async function confirmDelete() {
    if (pendingDelete === null) return;

    const target = pendingDelete;
    setDeleting(true);
    const result = await safely(function remove() {
      return target.kind === "text"
        ? deleteTagAction({ mode: "text", normalizedText: target.row.normalizedText })
        : deleteTagAction({ mode: "catalog", tagId: target.tag.id });
    });
    setDeleting(false);

    if (result === null) {
      showNotice(t("error.generic"), "error");
      return;
    }
    if (!result.ok) {
      if (result.reason === "CUSTOM_TAG_DECIDED") {
        showNotice(t("error.decided"), "error");
      } else if (result.reason === "CATALOG_TAG_MISSING") {
        showNotice(t("error.tagMissing"), "error");
      } else {
        showNotice(t("error.generic"), "error");
      }
      return;
    }

    if (target.kind === "text") {
      removeRow(target.row.normalizedText);
    } else {
      const tagId = target.tag.id;
      setRemovedCatalog(function withoutTag(current) {
        const next = new Set(current);
        next.add(tagId);
        return next;
      });
    }
    setPendingDelete(null);
    showNotice(t("toast.deleted"), "success");
  }

  return (
    <Column size="wide" flexGrow={1} paddingVertical="$section-gap">
      <YStack gap="$grid-gap">
        <Heading level={1} kind="display-sm">
          {t("heading")}
        </Heading>

        {rows.length === 0 ? (
          <EmptyState title={t("empty")} />
        ) : (
          <div className={styles.scroll}>
            <table className={styles.table} data-testid="admin-tag-queue">
              <caption className={styles.caption}>{t("tableCaption")}</caption>
              <thead>
                <tr>
                  <th scope="col">{t("columns.text")}</th>
                  <th scope="col" className={styles.number}>
                    {t("columns.usage")}
                  </th>
                  <th scope="col">{t("columns.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(function renderRow(row) {
                  return (
                    <tr key={row.normalizedText}>
                      <td>{row.sampleText}</td>
                      <td className={styles.number}>{row.usageCount}</td>
                      <td className={styles.actions}>
                        <XStack gap="$2">
                          <Button
                            variant="outline"
                            label={t("approve")}
                            ariaLabel={t("approveLabel", { text: row.sampleText })}
                            onPress={function openApprove() {
                              setApproving(row);
                            }}
                          />
                          <Button
                            variant="ghost"
                            label={t("reject")}
                            ariaLabel={t("rejectLabel", { text: row.sampleText })}
                            onPress={function askReject() {
                              setPendingReject(row);
                            }}
                          />
                          <Button
                            variant="ghost"
                            label={t("delete")}
                            ariaLabel={t("deleteTextLabel", { text: row.sampleText })}
                            onPress={function askDelete() {
                              setPendingDelete({ kind: "text", row });
                            }}
                          />
                        </XStack>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </YStack>

      <YStack gap="$grid-gap">
        <Heading level={2} kind="heading">
          {t("catalogHeading")}
        </Heading>

        {catalogRows.length === 0 ? (
          <Text kind="body" color="$muted-foreground">
            {t("catalogEmpty")}
          </Text>
        ) : (
          <div className={styles.scroll}>
            <table className={styles.table} data-testid="admin-tag-catalog">
              <caption className={styles.caption}>{t("catalogCaption")}</caption>
              <thead>
                <tr>
                  <th scope="col">{t("columns.catalogTag")}</th>
                  <th scope="col">{t("columns.slug")}</th>
                  <th scope="col">{t("columns.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {catalogRows.map(function renderTag(tag) {
                  return (
                    <tr key={tag.id}>
                      <td>{tag.label}</td>
                      <td>{tag.slug}</td>
                      <td className={styles.actions}>
                        <Button
                          variant="ghost"
                          label={t("delete")}
                          ariaLabel={t("deleteCatalogLabel", { label: tag.label })}
                          onPress={function askDelete() {
                            setPendingDelete({ kind: "catalog", tag });
                          }}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </YStack>

      {approving ? (
        <ApproveTagForm
          key={approving.normalizedText}
          open
          item={approving}
          tags={catalogRows}
          onClose={function closeApprove() {
            setApproving(null);
          }}
          onApproved={handleApproved}
          onNotice={showNotice}
        />
      ) : null}

      <Dialog
        open={pendingReject !== null}
        role="alertdialog"
        title={t("rejectTitle")}
        description={t("rejectBody")}
        testID="admin-tag-reject"
        onClose={function cancelReject() {
          if (!rejecting) setPendingReject(null);
        }}
        actions={
          <XStack gap="$2" justifyContent="flex-end" flexWrap="wrap">
            <Button
              variant="ghost"
              label={t("cancel")}
              onPress={function cancel() {
                setPendingReject(null);
              }}
            />
            <Button
              variant="destructive"
              label={t("rejectConfirm")}
              busy={rejecting}
              onPress={function reject() {
                void confirmReject();
              }}
            />
          </XStack>
        }
      >
        <Text kind="body">{pendingReject?.sampleText ?? ""}</Text>
      </Dialog>

      <Dialog
        open={pendingDelete !== null}
        role="alertdialog"
        title={t("deleteTitle")}
        description={
          pendingDelete?.kind === "catalog" ? t("deleteCatalogBody") : t("deleteTextBody")
        }
        testID="admin-tag-delete"
        onClose={function cancelDelete() {
          if (!deleting) setPendingDelete(null);
        }}
        actions={
          <XStack gap="$2" justifyContent="flex-end" flexWrap="wrap">
            <Button
              variant="ghost"
              label={t("cancel")}
              onPress={function cancel() {
                setPendingDelete(null);
              }}
            />
            <Button
              variant="destructive"
              label={t("deleteConfirm")}
              busy={deleting}
              onPress={function remove() {
                void confirmDelete();
              }}
            />
          </XStack>
        }
      >
        <Text kind="body">
          {pendingDelete === null
            ? ""
            : pendingDelete.kind === "catalog"
              ? pendingDelete.tag.label
              : pendingDelete.row.sampleText}
        </Text>
      </Dialog>

      {notice ? (
        <Toast
          message={notice.message}
          tone={notice.tone}
          closeLabel={tAdmin("toastClose")}
          onClose={function dismiss() {
            setNotice(null);
          }}
          testID="admin-tag-toast"
        />
      ) : null}
    </Column>
  );
}

TagsView.displayName = "TagsView";
