// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";

/**
 * The phone half of the platform pair (D-84). React Native 0.88 has no
 * `aria-required`, so the same rule travels in the accessible name as a word:
 * the mock below swaps `./required-a11y` for its `.native` variant and the
 * components run with the props a phone would receive. This is a unit check of
 * the wiring, not a VoiceOver/TalkBack run.
 */
vi.mock("./required-a11y", async () => await import("./required-a11y.native"));

import { Choice, ChoiceList } from "./choice";
import { requiredA11yLabel, requiredA11yProps } from "./required-a11y.native";
import { TextField } from "./text-field";
import { createMount } from "./test-utils";

const mounted = createMount();

function noop() {}

describe("required-a11y (native): слово «обязательно» вместо aria-required", () => {
  it("добавляет слово к доступному имени и не отдаёт aria-required", () => {
    expect(requiredA11yLabel("Почта", true, "обязательно")).toBe("Почта, обязательно");
    expect(requiredA11yLabel("Почта", false, "обязательно")).toBe("Почта");
    expect(requiredA11yLabel("Почта", true, undefined)).toBe("Почта");
    expect(requiredA11yProps(true)).toEqual({});
  });

  it("поле получает слово в имени, звёздочка остаётся декоративной", async () => {
    const { container, render } = mounted();
    await render(
      <TextField
        label="Эл. почта"
        value=""
        onChangeText={noop}
        required
        requiredLabel="обязательно"
      />,
    );

    const input = container.querySelector("input") as HTMLInputElement;
    expect(input.getAttribute("aria-label")).toBe("Эл. почта, обязательно");
    expect(input.getAttribute("aria-required")).toBeNull();
    expect(container.querySelector("label")?.textContent).toBe("Эл. почта*");
  });

  it("группа радио получает слово в имени", async () => {
    const { container, render } = mounted();
    await render(
      <ChoiceList
        label="Кто видит"
        heading="Кто видит"
        variant="row"
        required
        requiredLabel="обязательно"
      >
        <Choice variant="row" label="Все" selected onPress={noop} />
      </ChoiceList>,
    );

    const group = container.querySelector('[role="radiogroup"]') as HTMLElement;
    expect(group.getAttribute("aria-label")).toBe("Кто видит, обязательно");
    expect(group.getAttribute("aria-required")).toBeNull();
  });
});
