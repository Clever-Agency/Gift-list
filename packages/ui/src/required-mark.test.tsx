// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { Choice, ChoiceList } from "./choice";
import { DateField } from "./date-field";
import { PasswordField, TextField } from "./text-field";
import { createMount } from "./test-utils";

const mounted = createMount();

function noop() {}

describe("обязательное поле: звёздочка и aria-required (D-84)", () => {
  it("TextField: у обязательного поля звёздочка в подписи и aria-required", async () => {
    const { container, render } = mounted();
    await render(<TextField label="Эл. почта" value="" onChangeText={noop} required />);

    const label = container.querySelector("label") as HTMLLabelElement;
    expect(label.textContent).toBe("Эл. почта*");
    const star = label.querySelector("[aria-hidden='true']");
    expect(star?.textContent).toBe("*");
    expect(star?.getAttribute("aria-hidden")).toBe("true");

    const input = container.querySelector("input") as HTMLInputElement;
    expect(input.getAttribute("aria-required")).toBe("true");
    // The star never enters the accessible name: the input keeps its own label.
    expect(input.getAttribute("aria-label")).toBe("Эл. почта");
  });

  it("TextField: у необязательного поля нет ни звёздочки, ни aria-required", async () => {
    const { container, render } = mounted();
    await render(<TextField label="Комментарий" value="" onChangeText={noop} />);

    const label = container.querySelector("label") as HTMLLabelElement;
    expect(label.textContent).toBe("Комментарий");
    expect(label.querySelector("[aria-hidden='true']")).toBeNull();
    const input = container.querySelector("input") as HTMLInputElement;
    expect(input.getAttribute("aria-required")).toBeNull();
  });

  it("PasswordField: обязательный пароль помечен звёздочкой и aria-required", async () => {
    const { container, render } = mounted();
    await render(
      <PasswordField
        label="Пароль"
        value=""
        onChangeText={noop}
        showLabel="Показать пароль"
        required
      />,
    );

    const label = container.querySelector("label") as HTMLLabelElement;
    expect(label.textContent).toBe("Пароль*");
    const input = container.querySelector("input") as HTMLInputElement;
    expect(input.getAttribute("aria-required")).toBe("true");
    // The reveal toggle is a separate control and is not required.
    const toggle = container.querySelector("[aria-label='Показать пароль']") as HTMLElement;
    expect(toggle.getAttribute("aria-required")).toBeNull();
  });

  it("DateField: обязательная дата помечена звёздочкой и aria-required", async () => {
    const { container, render } = mounted();
    await render(
      <DateField
        label="Подарю до"
        value="2026-12-10"
        onChange={noop}
        clearLabel="Убрать дату"
        clearable={false}
        required
      />,
    );

    const label = container.querySelector("label") as HTMLLabelElement;
    expect(label.textContent).toBe("Подарю до*");
    const input = container.querySelector("input") as HTMLInputElement;
    expect(input.getAttribute("aria-required")).toBe("true");
    // The label text, not the star: the browser reads the input's own label.
    expect(input.getAttribute("aria-label")).toBeNull();
  });

  it("ChoiceList: обязательная группа помечена звёздочкой в заголовке и aria-required", async () => {
    const { container, render } = mounted();
    await render(
      <ChoiceList label="Кто видит" heading="Кто видит" variant="row" required>
        <Choice variant="row" label="Все" selected onPress={noop} />
      </ChoiceList>,
    );

    expect(container.textContent).toContain("Кто видит*");
    const group = container.querySelector('[role="radiogroup"]') as HTMLElement;
    expect(group.getAttribute("aria-required")).toBe("true");
    expect(group.getAttribute("aria-label")).toBe("Кто видит");
  });

  it("ChoiceList: необязательная группа без звёздочки и без aria-required", async () => {
    const { container, render } = mounted();
    await render(
      <ChoiceList label="Пол" heading="Пол" variant="chip">
        <Choice variant="chip" label="Не указывать" selected onPress={noop} />
      </ChoiceList>,
    );

    expect(container.textContent).not.toContain("*");
    const group = container.querySelector('[role="radiogroup"]') as HTMLElement;
    expect(group.getAttribute("aria-required")).toBeNull();
  });
});
