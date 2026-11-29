import type { Meta, StoryObj } from "@storybook/react";
import { Button, Text, YStack } from "@gift-list/ui";
import { AnonymousScreen } from "./anonymous-screen";
import { NavLink } from "./nav-link";
import { PasswordField, TextField } from "./text-field";

/**
 * The frame of the anonymous screens: the skip link, the `main` landmark, the
 * screen title as the one `h1`, the brand line, the footer and the page scroll
 * around whatever the screen passes. The brand comes from `PRODUCT_NAME`
 * in `packages/contracts` (AD-24); the catalog mocks the app config module and
 * shows «WishMoon».
 *
 * CLE-158 (П10.4): the frame passes `starfieldIntensity="subtle"` to `Screen`,
 * so the decorative field behind the form is dimmer than on other pages and the
 * fields read first. The fields themselves stay on the opaque `$surface`.
 */
const meta = {
  title: "App/AnonymousScreen",
  component: AnonymousScreen,
  tags: ["autodocs"],
  // `screenFrame`: the frame is the page itself, so the catalog gives it the viewport.
  parameters: { layout: "fullscreen", screenFrame: true },
  args: { title: "Вход" },
} satisfies Meta<typeof AnonymousScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

function noop() {}

/** A title only: the invite and other stub screens use the frame as it is. */
export const TitleOnly: Story = {
  tags: ["!dev"],
};

/** The sign-in screen: fields, the primary action and a link to registration. */
export const SignInForm: Story = {
  render: function SignInFormStory(args) {
    return (
      <AnonymousScreen {...args}>
        <YStack gap="$grid-gap">
          <TextField label="Email" value="" onChangeText={noop} />
          <TextField label="Пароль" value="" onChangeText={noop} />
          <Button label="Войти" onPress={noop} />
          <NavLink href="/register">Зарегистрироваться</NavLink>
        </YStack>
      </AnonymousScreen>
    );
  },
};

/** A long title at 360 px: the heading wraps, the footer stays at the bottom. */
export const LongTitleNarrow: Story = {
  tags: ["!dev"],
  args: { title: "Сброс пароля для аккаунта WishMoon" },
  render: function LongTitleNarrowStory(args) {
    return (
      <AnonymousScreen {...args}>
        <YStack gap="$grid-gap">
          <Text tone="muted">
            Введите email, и мы пришлём ссылку для нового пароля. Письмо приходит в течение
            нескольких минут.
          </Text>
          <TextField label="Email" value="" onChangeText={noop} />
          <Button label="Отправить письмо" onPress={noop} />
        </YStack>
      </AnonymousScreen>
    );
  },
  globals: { viewport: { value: "w360" } },
};

/** Registration with a matching confirmation: the field has no error line. */
export const RegisterConfirmMatches: Story = {
  args: { title: "Регистрация" },
  render: function RegisterConfirmMatchesStory(args) {
    return (
      <AnonymousScreen {...args}>
        <YStack gap="$grid-gap">
          <TextField label="Email" value="anna@example.com" onChangeText={noop} />
          <PasswordField
            label="Пароль"
            value="wishmoon-demo"
            onChangeText={noop}
            showLabel="Показать пароль"
          />
          <PasswordField
            label="Повторите пароль"
            value="wishmoon-demo"
            onChangeText={noop}
            showLabel="Показать пароль"
          />
          <TextField label="Имя" value="Анна" onChangeText={noop} />
          <TextField label="Ник" value="anna" onChangeText={noop} />
          <Button label="Зарегистрироваться" onPress={noop} />
        </YStack>
      </AnonymousScreen>
    );
  },
};

/**
 * The same form once the confirmation was settled and does not match: the error
 * replaces the hint line under the second password and turns its border
 * destructive, as every field error does.
 */
export const RegisterConfirmMismatch: Story = {
  tags: ["!dev"],
  args: { title: "Регистрация" },
  render: function RegisterConfirmMismatchStory(args) {
    return (
      <AnonymousScreen {...args}>
        <YStack gap="$grid-gap">
          <TextField label="Email" value="anna@example.com" onChangeText={noop} />
          <PasswordField
            label="Пароль"
            value="wishmoon-demo"
            onChangeText={noop}
            showLabel="Показать пароль"
          />
          <PasswordField
            label="Повторите пароль"
            value="wishmoon-demo2"
            onChangeText={noop}
            error="Пароли не совпадают."
            showLabel="Показать пароль"
          />
          <TextField label="Имя" value="Анна" onChangeText={noop} />
          <TextField label="Ник" value="anna" onChangeText={noop} />
          <Button label="Зарегистрироваться" onPress={noop} />
        </YStack>
      </AnonymousScreen>
    );
  },
};

/** Two anonymous screens share one frame: the page column keeps `max-form`. */
export const WideWindow: Story = {
  tags: ["!dev"],
  render: function WideWindowStory(args) {
    return (
      <AnonymousScreen {...args}>
        <YStack gap="$grid-gap">
          <TextField label="Email" value="" onChangeText={noop} />
          <Button label="Войти" onPress={noop} />
        </YStack>
      </AnonymousScreen>
    );
  },
  globals: { viewport: { value: "w768" } },
};
