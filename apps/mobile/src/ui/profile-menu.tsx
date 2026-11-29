import { Pressable, ringInset, Text, YStack } from "@gift-list/ui";
import { useTranslations } from "use-intl";
import { SupportLink } from "@/ui/support-link";

export type ProfileMenuProps = {
  /**
   * «Мой профиль» opens `/u/{nick}`; the screen owns the navigation, so the menu
   * stays a plain list of rows (stories and tests hand in their own callbacks).
   */
  onOpenProfile: () => void;
  onOpenCollections: () => void;
  onOpenSettings: () => void;
  onSignOut: () => void;
  /** The sign-out request is in flight: a second tap sends nothing. */
  signingOut?: boolean;
  testID?: string;
};

type ProfileRowProps = {
  label: string;
  /** A second line under the label, e.g. «Как меня видят другие». */
  hint?: string;
  onPress: () => void;
  destructive?: boolean;
  disabled?: boolean;
  /** The last row closes the rounded card: no divider under it. */
  last?: boolean;
  testID?: string;
};

/**
 * One row of «Профиль»: the whole row is the target (44 px), the text is `button`
 * and the destructive «Выйти» is coral (`DESIGN.md` → Colors → Destructive).
 */
function ProfileRow({
  label,
  hint,
  onPress,
  destructive = false,
  disabled = false,
  last = false,
  testID,
}: ProfileRowProps) {
  return (
    <Pressable
      role="button"
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      width="100%"
      minHeight="$row-height"
      justifyContent="center"
      paddingHorizontal="$3"
      paddingVertical={12}
      borderBottomWidth={last ? 0 : 1}
      borderColor="$border"
      cursor="pointer"
    >
      <Text kind="button" tone={destructive ? "destructive" : "primary"}>
        {label}
      </Text>
      {hint ? (
        <Text kind="caption" tone="muted">
          {hint}
        </Text>
      ) : null}
    </Pressable>
  );
}

ProfileRow.displayName = "ProfileRow";

/**
 * «Профиль» (Story 6.2, CLE-129): the sections of the signed-in person in one
 * place — «Мой профиль» with the «Как меня видят другие» line, «Подборки»,
 * «Настройки», «Написать в техподдержку» and «Выйти». «Подборки» joined the
 * menu with Story 10.1 (`DESIGN.md` → «Профиль»); the full user menu of the side
 * bar is Story 6.3.
 *
 * The rows are the same actions the old temporary footer of «Мой вишлист» carried
 * (`EXPERIENCE.md` → Доступность: «Написать в техподдержку» у вошедшего — в
 * «Профиле»). The menu reads no data and sends nothing: the screen owns the
 * session and the routes.
 */
export function ProfileMenu({
  onOpenProfile,
  onOpenCollections,
  onOpenSettings,
  onSignOut,
  signingOut = false,
  testID = "profile-menu",
}: ProfileMenuProps) {
  const nav = useTranslations("app.nav");
  const collections = useTranslations("app.collections");
  const settings = useTranslations("app.settings");
  const profile = useTranslations("app.profile");
  const wishlist = useTranslations("app.myWishlist");

  return (
    <YStack
      testID={testID}
      width="100%"
      maxWidth="$max-content"
      alignSelf="center"
      borderWidth={1}
      borderColor="$border"
      borderRadius="$md"
      backgroundColor="$surface"
      overflow="hidden"
      // The card clips its rounded corners, and every row is a `Pressable` with
      // the focus ring: the inset keeps the ring whole, the divider of the last
      // row goes away so no line floats above the bottom border
      // (`docs/ui-rules.md` §1, D-84).
      padding={ringInset}
    >
      <ProfileRow
        label={nav("myProfile")}
        hint={profile("myProfileHint")}
        onPress={onOpenProfile}
        testID={`${testID}-my-profile`}
      />
      <ProfileRow
        label={collections("title")}
        onPress={onOpenCollections}
        testID={`${testID}-collections`}
      />
      <ProfileRow
        label={settings("title")}
        onPress={onOpenSettings}
        testID={`${testID}-settings`}
      />
      {/* «Написать в техподдержку» stays the shared `SupportLink` (AD-24): one
          address and one press behaviour across the footer and the profile. */}
      <YStack
        testID={`${testID}-support`}
        minHeight="$row-height"
        justifyContent="center"
        paddingHorizontal="$3"
        borderBottomWidth={1}
        borderColor="$border"
      >
        <SupportLink />
      </YStack>
      <ProfileRow
        label={wishlist("logout")}
        onPress={onSignOut}
        destructive
        disabled={signingOut}
        last
        testID={`${testID}-sign-out`}
      />
    </YStack>
  );
}

ProfileMenu.displayName = "ProfileMenu";
