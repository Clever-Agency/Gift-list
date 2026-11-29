import type { EditorialItemDetail } from "@gift-list/contracts";
import {
  Button,
  Column,
  Heading,
  HeartButton,
  PageContainer,
  PageScroll,
  SafeArea,
  Screen,
  Text,
  WishPhoto,
  YStack,
} from "@gift-list/ui";
import { router, Stack } from "expo-router";
import { openURL } from "expo-linking";
import type { ReactNode } from "react";
import { Platform } from "react-native";
import { useTranslations } from "use-intl";
import { getBrandName } from "@/config/env";
import { pressLink } from "@/navigation/link-press";
import { NavLink } from "@/ui/nav-link";
import { NotFoundScreen } from "@/ui/not-found-screen";
import { SiteFooter } from "@/ui/site-footer";

/** One published idea: the loaded page, a 404 or a failed read. */
export type CollectionItemState =
  | { status: "loading" }
  | { status: "ready"; item: EditorialItemDetail }
  | { status: "missing" }
  | { status: "error"; kind: "network" | "generic" };

export type CollectionItemScreenProps = {
  state: CollectionItemState;
  onRetry: () => void;
};

/**
 * Story 3.6 / D-75 (FR-62): the page of one idea of a published collection at
 * `/collections/[id]/items/[itemId]`. It opens with the picture (the real one, or the
 * v8 stand-in), then the title, the full description and the store link; the round
 * heart over the photo opens the new-wish form prefilled from the idea, and «Назад к
 * подборке» returns to the collection the idea came from (rule 13 of
 * `docs/ui-rules.md`). The «Добавить в мой вишлист» button and its «Добавлено» state
 * are gone (D-75).
 *
 * A draft collection, an unpublished idea and an unknown pair are the one
 * `NOT_FOUND`, so the page shows the app's 404 and cannot tell them apart (AD-12).
 * The read, the session and the toast belong to the route.
 */
export function CollectionItemScreen({ state, onRetry }: CollectionItemScreenProps) {
  const t = useTranslations("app.collections");
  const brand = getBrandName();

  if (state.status === "missing") return <NotFoundScreen />;

  const title = state.status === "ready" ? state.item.title : t("itemPageTitle", { brand });

  let content: ReactNode;
  if (state.status === "loading") {
    content = (
      <Text kind="body" testID="idea-loading">
        {t("itemLoading")}
      </Text>
    );
  } else if (state.status === "error") {
    content = (
      <YStack
        width="100%"
        maxWidth="$max-form"
        alignSelf="center"
        paddingVertical="$4"
        gap="$grid-gap"
      >
        <Text tone="muted" textAlign="center" testID="idea-load-error">
          {state.kind === "network" ? t("loadError") : t("loadErrorGeneric")}
        </Text>
        <Button label={t("retry")} onPress={onRetry} testID="idea-retry" />
      </YStack>
    );
  } else {
    const item = state.item;
    const link = item.linkUrl;
    // D-75: the heart is a link to the new-wish form, prefilled from the idea; the
    // idea endpoint is addressed by the pair, so the collection id rides along (P3.4).
    const heartHref =
      `/gifts/new?from=collection-item:${encodeURIComponent(item.id)}` +
      `&collectionId=${encodeURIComponent(item.collectionId)}`;
    content = (
      <YStack gap="$4" flexGrow={1} testID="idea-detail">
        <YStack position="relative" width="100%">
          <WishPhoto title={item.title} url={item.imageUrl} testID="idea-photo" />
          <YStack position="absolute" top="$2" right="$2">
            <HeartButton
              label={t("addToWishlist")}
              href={heartHref}
              onPress={
                Platform.OS === "web"
                  ? pressLink(heartHref)
                  : function openHeart() {
                      router.navigate(heartHref);
                    }
              }
              testID="idea-heart"
            />
          </YStack>
        </YStack>
        <Heading level={1} kind="display-sm">
          {item.title}
        </Heading>
        {item.description ? <Text kind="body">{item.description}</Text> : null}
        {link ? (
          <YStack gap="$1">
            <Text kind="label" tone="muted">
              {t("link")}
            </Text>
            {/* The web keeps a real `<a href>`; a phone hands the URL to the browser. */}
            <Button
              label={link}
              href={link}
              variant="ghost"
              ariaLabel={`${t("link")}: ${link}`}
              onPress={
                Platform.OS === "web"
                  ? undefined
                  : function openIdeaLink() {
                      void openURL(link);
                    }
              }
            />
          </YStack>
        ) : null}
        <YStack flexGrow={1} />
        {/* Правило 13: «Назад» ведёт в подборку, из которой открыли идею. */}
        <NavLink href={`/collections/${encodeURIComponent(item.collectionId)}`}>
          {t("itemBack")}
        </NavLink>
      </YStack>
    );
  }

  return (
    <Screen>
      <SafeArea>
        <Stack.Screen options={{ title }} />
        <PageScroll testID="idea-page">
          <PageContainer>
            <Column
              size="content"
              flexGrow={1}
              paddingHorizontal="$page-gutter medium:$page-gutter-lg"
              paddingTop="$page-gutter"
              gap="$2"
            >
              <YStack flexGrow={1} paddingBottom="$section-gap" gap="$grid-gap">
                {content}
              </YStack>
              <SiteFooter />
            </Column>
          </PageContainer>
        </PageScroll>
      </SafeArea>
    </Screen>
  );
}

CollectionItemScreen.displayName = "CollectionItemScreen";
