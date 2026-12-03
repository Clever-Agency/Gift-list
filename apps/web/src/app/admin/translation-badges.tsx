"use client";

import { createTranslator } from "next-intl";
import { DEFAULT_LOCALE, type TranslationState, type TranslationStatus } from "@gift-list/contracts";
import { getWebMessages } from "@gift-list/contracts/web-messages";
import { Text, XStack } from "@gift-list/ui";

const messages = getWebMessages(DEFAULT_LOCALE);
const t = createTranslator({ locale: DEFAULT_LOCALE, messages, namespace: "web.admin.collections" });

/** The i18n key of every fill state, so the wording lives in one place. */
const STATE_KEYS = {
  translated: "state.translated",
  missing: "state.missing",
  outdated: "state.outdated",
} as const;

/** `Story 10.3`: the visible name of one fill state («Переведено», «Нет перевода»). */
export function translationStateLabel(state: TranslationState): string {
  return t(STATE_KEYS[state]);
}

export type TranslationBadgesProps = {
  /** One entry per supported language, in the declared order. */
  states: readonly TranslationStatus[];
};

/**
 * `DESIGN.md` → `/admin` / Story 10.3: the fill of every language as a badge —
 * the language code and the state, not colour alone. The list uses it in its
 * «Переводы» column and the idea editor repeats it above the language fields.
 * Plain text in a frame: nothing here is pressable (rule 17 of
 * `docs/ui-rules.md`).
 */
export function TranslationBadges({ states }: TranslationBadgesProps) {
  return (
    <XStack gap="$2" flexWrap="wrap" alignItems="center">
      {states.map(function renderBadge(status) {
        const outdated = status.state === "outdated";
        return (
          <XStack
            key={status.locale}
            paddingHorizontal="$2"
            paddingVertical="$1"
            borderWidth={1}
            borderColor="$border"
            borderRadius="$sm"
            backgroundColor="$surface"
          >
            <Text
              kind="caption"
              tone={status.state === "missing" ? "muted" : "default"}
              color={outdated ? "$warning" : undefined}
            >
              {`${status.locale.toUpperCase()} · ${translationStateLabel(status.state)}`}
            </Text>
          </XStack>
        );
      })}
    </XStack>
  );
}

TranslationBadges.displayName = "TranslationBadges";
