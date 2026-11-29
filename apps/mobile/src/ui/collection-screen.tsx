import type { EditorialCollectionDetail } from "@gift-list/contracts";
import {
  Button,
  Column,
  Heading,
  HeartButton,
  joinCardName,
  LoadingCards,
  PageContainer,
  PageScroll,
  SafeArea,
  Screen,
  Text,
  WishCard,
  YStack,
} from "@gift-list/ui";
import { router, Stack } from "expo-router";
import type { ReactNode } from "react";
import { Platform } from "react-native";
import { useTranslations } from "use-intl";
import { getBrandName } from "@/config/env";
import { pressLink } from "@/navigation/link-press";
import { CardGridList } from "@/ui/card-grid-list";
import { NotFoundScreen } from "@/ui/not-found-screen";
import { SiteFooter } from "@/ui/site-footer";
import { useCardGrid } from "@/ui/use-card-grid";

/** One published collection: the loaded grid, the skeleton, a 404 or a failed read. */
export type CollectionState =
  | { status: "loading" }
  | { status: "ready"; collection: EditorialCollectionDetail }
  | { status: "missing" }
  | { status: "error"; kind: "network" | "generic" };

export type CollectionScreenProps = {
  state: CollectionState;
  onRetry: () => void;
};

/**
 * Story 10.1 / Story 3.6 (CLE-143, CLE-151, `EXPERIENCE.md` → «Подборки», D-75):
 * one published collection as a grid of idea cards — `WishCard` with the picture or
 * the v8 stand-in, the title and the note in two lines each (rule 6 of
 * `docs/ui-rules.md`) and the round heart over the photo. The card opens the idea
 * page `/collections/{id}/items/{itemId}`; the heart opens the new-wish form
 * prefilled from the idea
 * (`/gifts/new?from=collection-item:{id}&collectionId={id}`). The store link
 * and the full description live on the idea page, and «Добавить в мой вишлист» is
 * gone (D-75).
 *
 * A draft, a future publication and an unknown id are the one `NOT_FOUND`, so
 * the screen shows the app's 404 page and cannot tell them apart (AD-12).
 * The request and the session belong to the route.
 */
export function CollectionScreen({ state, onRetry }: CollectionScreenProps) {
  const t = useTranslations("app.collections");
  const brand = getBrandName();
  // D-84 п. 18: the web grid is CSS grid, so a card fills its cell.
  const { cardWidth } = useCardGrid();

  if (state.status === "missing") return <NotFoundScreen />;

  const title = state.status === "ready" ? state.collection.title : t("title");

  let content: ReactNode;
  if (state.status === "loading") {
    content = (
      <LoadingCards
        testID="collection-loading"
        label={t("detailLoading")}
        width={cardWidth}
        count={4}
      />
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
        <Text tone="muted" textAlign="center" testID="collection-load-error">
          {state.kind === "network" ? t("loadError") : t("loadErrorGeneric")}
        </Text>
        <Button label={t("retry")} onPress={onRetry} testID="collection-retry" />
      </YStack>
    );
  } else {
    const { id: collectionId, items } = state.collection;
    content = (
      <YStack gap="$2">
        <Heading level={1} kind="display-sm">
          {state.collection.title}
        </Heading>
        {state.collection.description ? (
          <Text tone="muted">{state.collection.description}</Text>
        ) : null}
        <YStack paddingTop="$2">
          <CardGridList label={t("ideasLabel")} testID="collection-items">
            {items.map(function renderItem(item) {
              const ideaHref =
                `/collections/${encodeURIComponent(collectionId)}` +
                `/items/${encodeURIComponent(item.id)}`;
              const heartHref =
                `/gifts/new?from=collection-item:${encodeURIComponent(item.id)}` +
                `&collectionId=${encodeURIComponent(collectionId)}`;
              return (
                // The cell is the `listitem`, and the heart is its sibling: the card
                // target stays a link and no control is nested in another one.
                <YStack key={item.id} role="listitem" position="relative" width={cardWidth}>
                  <WishCard
                    title={item.title}
                    description={item.description}
                    imageUrl={item.imageUrl}
                    width="100%"
                    listItem={false}
                    href={ideaHref}
                    onPress={
                      Platform.OS === "web"
                        ? pressLink(ideaHref)
                        : function openIdea() {
                            router.navigate(ideaHref);
                          }
                    }
                    pressLabel={joinCardName([item.title, item.description])}
                    testID={`collection-item-${item.id}`}
                  />
                  <YStack position="absolute" top="$2" right="$2" zIndex="$base">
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
                      testID={`collection-heart-${item.id}`}
                    />
                  </YStack>
                </YStack>
              );
            })}
          </CardGridList>
        </YStack>
      </YStack>
    );
  }

  return (
    <Screen>
      <SafeArea>
        <Stack.Screen
          options={{ title: state.status === "ready" ? title : t("pageTitle", { brand }) }}
        />
        <PageScroll testID="collection-page">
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

CollectionScreen.displayName = "CollectionScreen";
