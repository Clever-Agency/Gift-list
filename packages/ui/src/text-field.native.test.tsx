import { createRef } from "react";
import { expect, it, vi } from "vitest";
import { createMount } from "./test-utils";
import { PasswordField, SearchField, TextField, type FieldInputRef } from "./text-field";

vi.mock("@tamagui/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tamagui/core")>()),
  isWeb: false,
}));
vi.mock("./hover", async () => await import("./hover.native"));

// Reproduce the native driver's host replacement with Tamagui's real animation
// selection logic. In happy-dom a <div> stands in for Animated.View and the
// web input host stands in for TextInput.
vi.mock("./animations", async function replaceAnimatedHost(importOriginal) {
  const { animations } = await importOriginal<typeof import("./animations")>();

  function AnimatedView() {
    return <div />;
  }
  AnimatedView.displayName = "AnimatedView";

  return {
    animations: {
      ...animations,
      needsCustomComponent: true,
      View: AnimatedView,
    },
  };
});

const mounted = createMount();

function noop() {}

it("телефон, описание, пароль и поиск сохраняют фокусируемый элемент ввода", async () => {
  const { container, render } = mounted();
  const phone = createRef<FieldInputRef>();
  const description = createRef<FieldInputRef>();
  const password = createRef<FieldInputRef>();
  const search = createRef<FieldInputRef>();

  await render(
    <>
      <TextField
        ref={phone}
        label="Телефон"
        value=""
        onChangeText={noop}
        input={{ type: "tel", keyboardType: "phone-pad" }}
      />
      <TextField ref={description} label="Описание" value="" onChangeText={noop} multiline />
      <PasswordField
        ref={password}
        label="Пароль"
        value=""
        onChangeText={noop}
        showLabel="Показать пароль"
      />
      <SearchField
        ref={search}
        label="Поиск"
        placeholder="Ник"
        value=""
        onChangeText={noop}
        clearLabel="Очистить"
      />
    </>,
  );

  for (const [ref, selector] of [
    [phone, 'input[type="tel"]'],
    [description, "textarea"],
    [password, 'input[type="password"]'],
    [search, 'input[aria-label="Поиск"]'],
  ] as const) {
    const host = container.querySelector(selector);
    expect(host).not.toBeNull();
    expect(ref.current).toBe(host);
    ref.current?.focus();
    expect(document.activeElement).toBe(host);
  }
});
