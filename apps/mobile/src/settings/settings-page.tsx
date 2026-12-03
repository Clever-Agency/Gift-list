import {
  Column,
  Heading,
  PageContainer,
  PageScroll,
  Pressable,
  SafeArea,
  Screen,
  Text,
  YStack,
} from "@gift-list/ui";
import { Stack } from "expo-router";
import type { ReactNode } from "react";
import { useTranslations } from "use-intl";
import { getBrandName } from "@/config/env";
import { SiteFooter } from "@/ui/site-footer";

/**
 * The frame of the settings pages (CLE-152, D-72): the brand line, the «Назад»
 * row, the `h1` and the form-width column of the app (`DESIGN.md` → Layout →
 * max-form). All four pages of the hub share it, so the gutter and the rhythm of
 * the section gaps are one place.
 *
 * The frame reads the brand and the footer copy and nothing else: the session
 * guard, the data and the routes belong to the screens. The column takes the
 * gutter from the Tamagui media clause, so the window width is never read in JS
 * (W12.16) and the browser turns `medium` into a CSS media query.
 */
export function SettingsPage({
  title,
  screenTitle,
  backLabel,
  onBack,
  children,
  testID,
}: {
  /** The `h1` of the page: «Настройки», «Личные данные», … */
  title: string;
  /** The native header / browser title, e.g. «Настройки — WishMoon». */
  screenTitle: string;
  backLabel: string;
  onBack: () => void;
  children: ReactNode;
  /** The page id of the tests and the stories: «settings», «settings-personal», … */
  testID: string;
}) {
  const brand = getBrandName();
  const common = useTranslations("common");

  return (
    <Screen starfieldIntensity="subtle">
      <SafeArea>
        <Stack.Screen options={{ title: screenTitle }} />
        <PageScroll testID={`${testID}-page`} keyboardShouldPersistTaps="handled">
          <PageContainer>
            <Column
              size="form"
              flexGrow={1}
              paddingHorizontal="$page-gutter medium:$page-gutter-lg"
              paddingTop="$page-gutter"
              gap="$2"
            >
              <Pressable
                role="button"
                aria-label={backLabel}
                onPress={onBack}
                alignSelf="flex-start"
                justifyContent="center"
                minHeight="$touch-target"
                minWidth="$touch-target"
              >
                <Text kind="button" tone="primary">
                  {backLabel}
                </Text>
              </Pressable>
              <Text kind="display-sm" tone="primary" textAlign="center">
                {common("brandName", { brand })}
              </Text>
              <Heading level={1}>{title}</Heading>
              {/* The content rhythm `$2` top and `section-gap` bottom is the one
                  the screen had before the hub (W12.16). */}
              <YStack flexGrow={1} paddingTop="$2" paddingBottom="$section-gap">
                {children}
              </YStack>
              <SiteFooter />
            </Column>
          </PageContainer>
        </PageScroll>
      </SafeArea>
    </Screen>
  );
}

SettingsPage.displayName = "SettingsPage";
