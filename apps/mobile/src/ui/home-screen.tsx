import type { EditorialCollectionSummary } from "@gift-list/contracts";
import {
  Button,
  CollectionCard,
  Column,
  HeartButton,
  Heading,
  joinCardName,
  LoadingCards,
  PageContainer,
  PageScroll,
  SafeArea,
  Screen,
  Text,
  WishCard,
  XStack,
  YStack,
} from "@gift-list/ui";
import { router, Stack } from "expo-router";
import type { ReactNode } from "react";
import { Platform } from "react-native";
import { useTranslations } from "use-intl";
import { getBrandName } from "@/config/env";
import { pressLink } from "@/navigation/link-press";
import { CardGridList } from "@/ui/card-grid-list";
import {
  HOME_COLLECTIONS_LIMIT,
  greetingName,
  type HomeIdea,
} from "@/ui/home-feed";
import { NavLink } from "@/ui/nav-link";
import { NotificationBell } from "@/ui/notification-bell";
import { SiteFooter } from "@/ui/site-footer";
import { useCardGrid } from "@/ui/use-card-grid";

/** The home page: the greeting with the newest collections and ideas, or the read states. */
export type HomeState =
  | { status: "loading" }
  | {
      status: "ready";
      collections: EditorialCollectionSummary[];
      ideas: HomeIdea[];
    }
  | { status: "error"; kind: "network" | "generic" };

export type HomeScreenProps = {
  state: HomeState;
  /** The stored name; an empty one is replaced by the nick on the route. */
  userName: string;
  onRetry: () => void;
};

/**
 * «Главная» `/` — the showroom of D-70 (CLE-152, П4.3, `EXPERIENCE.md` →
 * «Главная»): «Привет, {имя}» with the notification bell, then «Подборки» with
 * «Все подборки» → `/collections`, then «Идеи для вас» — the newest ideas of the
 * published collections.
 *
 * The page draws only the state it is handed; the session, the requests and the
 * toast belong to the route, so a screen switch never reads twice.
 *
 * D-70 / решение 6: there is no partner slider block and no empty space for one.
 * `PartnerStoreRail` stays a catalog-only draft in `packages/ui`; it comes back
 * here in the same commit that brings a partners source — until then the page
 * renders nothing at all for it.
 *
 * The sections follow the rule «no empty blocks»: an empty answer draws neither
 * «Подборки» nor «Идеи для вас», only the greeting. Long-page layout: everything
 * scrolls in the one `PageScroll`.
 */
export function HomeScreen({ state, userName, onRetry }: HomeScreenProps) {
  const t = useTranslations("app.home");
  const collections = useTranslations("app.collections");
  const common = useTranslations("common");
  const brand = getBrandName();
  // D-84 п. 18: the web grid is a CSS grid, so a card fills its cell.
  const { cardWidth } = useCardGrid();
  const name = greetingName(userName);

  let content: ReactNode;
  if (state.status === "loading") {
    content = (
      <LoadingCards
        testID="home-loading"
        label={t("loading")}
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
        <Text tone="muted" textAlign="center" testID="home-load-error">
          {state.kind === "network" ? t("loadError") : t("loadErrorGeneric")}
        </Text>
        <Button label={t("retry")} onPress={onRetry} testID="home-retry" />
      </YStack>
    );
  } else {
    const preview = state.collections.slice(0, HOME_COLLECTIONS_LIMIT);
    content = (
      <>
        {preview.length > 0 ? (
          <HomeSection
            heading={t("collections")}
            action={
              <YStack marginLeft="auto">
                <NavLink href="/collections">{t("allCollections")}</NavLink>
              </YStack>
            }
            testID="home-collections-section"
          >
            <CardGridList label={t("collections")} testID="home-collections">
              {preview.map(function renderCollection(collection) {
                const count = collections("itemCount", { count: collection.itemCount });
                const href = `/collections/${encodeURIComponent(collection.id)}`;
                return (
                  <YStack
                    key={collection.id}
                    role="listitem"
                    width={cardWidth}
                    alignItems="stretch"
                  >
                    <CollectionCard
                      testID={`home-collection-${collection.id}`}
                      title={collection.title}
                      count={count}
                      coverUrl={collection.coverImageUrl}
                      width="100%"
                      pressLabel={`${collection.title}, ${count}`}
                      onPress={
                        Platform.OS === "web"
                          ? pressLink(href)
                          : function openCollection() {
                              router.navigate(href);
                            }
                      }
                    />
                  </YStack>
                );
              })}
            </CardGridList>
          </HomeSection>
        ) : null}
        {state.ideas.length > 0 ? (
          <HomeSection heading={t("ideas")} testID="home-ideas-section">
            <CardGridList label={t("ideas")} testID="home-ideas">
              {state.ideas.map(function renderIdea(idea) {
                return (
                  <HomeIdeaCard
                    key={idea.id}
                    idea={idea}
                    width={cardWidth}
                    heartLabel={collections("addToWishlist")}
                  />
                );
              })}
            </CardGridList>
          </HomeSection>
        ) : null}
      </>
    );
  }

  return (
    <Screen>
      <SafeArea>
        <Stack.Screen options={{ title: t("pageTitle", { brand }) }} />
        <PageScroll testID="home-page">
          <PageContainer>
            <Column
              size="wide"
              flexGrow={1}
              paddingHorizontal="$page-gutter medium:$page-gutter-lg"
              paddingTop="$page-gutter"
              gap="$2"
            >
              <Text kind="display-sm" tone="primary" textAlign="center">
                {common("brandName", { brand })}
              </Text>
              <XStack
                testID="home-header"
                alignItems="center"
                justifyContent="space-between"
                gap="$2"
              >
                <Heading level={1} flexShrink={1} testID="home-greeting">
                  {name === "" ? t("greetingNoName") : t("greeting", { name })}
                </Heading>
                <NotificationBell />
              </XStack>
              <YStack
                testID="home-content"
                flexGrow={1}
                paddingTop="$2"
                paddingBottom="$section-gap"
                gap="$section-gap"
              >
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

HomeScreen.displayName = "HomeScreen";

/** One headed block of the page: the heading row and its cards. */
function HomeSection({
  heading,
  action,
  children,
  testID,
}: {
  heading: string;
  action?: ReactNode;
  children: ReactNode;
  testID?: string;
}) {
  return (
    <YStack gap="$2" testID={testID}>
      <XStack alignItems="center" gap="$2">
        <Heading level={2} flexShrink={1}>
          {heading}
        </Heading>
        {action}
      </XStack>
      {children}
    </YStack>
  );
}

HomeSection.displayName = "HomeSection";

/**
 * One idea of the home feed: the same `WishCard` + heart pair as the collection
 * screen (`D-75`), so the card opens the idea page and the heart opens the new-wish
 * form prefilled from it. The cell is the `listitem`; the card stays a link and the
 * heart is its sibling, so no control is nested in another one.
 */
function HomeIdeaCard({
  idea,
  width,
  heartLabel,
}: {
  idea: HomeIdea;
  width: number | string;
  heartLabel: string;
}) {
  const ideaHref =
    `/collections/${encodeURIComponent(idea.collectionId)}` +
    `/items/${encodeURIComponent(idea.id)}`;
  const heartHref =
    `/gifts/new?from=collection-item:${encodeURIComponent(idea.id)}` +
    `&collectionId=${encodeURIComponent(idea.collectionId)}`;

  return (
    <YStack role="listitem" position="relative" width={width}>
      <WishCard
        title={idea.title}
        description={idea.description}
        imageUrl={idea.imageUrl}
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
        pressLabel={joinCardName([idea.title, idea.description])}
        testID={`home-idea-${idea.id}`}
      />
      <YStack position="absolute" top="$2" right="$2" zIndex="$base">
        <HeartButton
          label={heartLabel}
          href={heartHref}
          onPress={
            Platform.OS === "web"
              ? pressLink(heartHref)
              : function openHeart() {
                  router.navigate(heartHref);
                }
          }
          testID={`home-idea-heart-${idea.id}`}
        />
      </YStack>
    </YStack>
  );
}

HomeIdeaCard.displayName = "HomeIdeaCard";
