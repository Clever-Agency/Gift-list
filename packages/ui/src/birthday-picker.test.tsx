// @vitest-environment happy-dom
import { act } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  BirthdayPicker,
  birthdayDaysInMonth,
  isBirthdayValue,
  type BirthdayPickerProps,
} from "./birthday-picker";
import { createMount, settle } from "./test-utils";

const mounted = createMount();

const MONTHS = [
  "январь",
  "февраль",
  "март",
  "апрель",
  "май",
  "июнь",
  "июль",
  "август",
  "сентябрь",
  "октябрь",
  "ноябрь",
  "декабрь",
] as const;

/** The fixture phrase the screen passes as `formatValue` (the real copy is i18n). */
function formatValue(value: { day: number; month: number }): string {
  return `${value.day} ${MONTHS[value.month - 1]}`;
}

function noop() {}

function props(overrides: Partial<BirthdayPickerProps> = {}): BirthdayPickerProps {
  return {
    label: "День рождения",
    value: null,
    onChange: noop,
    months: MONTHS,
    emptyLabel: "Выбрать",
    monthLabel: "Месяц",
    dayLabel: "День",
    monthFirstLabel: "Сначала выберите месяц",
    doneLabel: "Готово",
    clearLabel: "Очистить",
    closeLabel: "Закрыть",
    formatValue,
    testID: "birthday",
    ...overrides,
  };
}

async function press(element: Element | null) {
  expect(element, "нажимаемый элемент").not.toBeNull();
  await act(async () => {
    (element as HTMLElement).click();
  });
}

async function pressKey(element: Element | null, key: string) {
  expect(element, "элемент для клавиши").not.toBeNull();
  await act(async () => {
    element?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  });
}

function byTestId(root: ParentNode, id: string): HTMLElement | null {
  return root.querySelector(`[data-testid='${id}']`);
}

async function openLayer(container: HTMLElement) {
  await press(byTestId(container, "birthday-trigger"));
  await settle();
  expect(document.querySelector("[role='dialog']")).not.toBeNull();
}

describe("birthdayDaysInMonth / isBirthdayValue", () => {
  it("февраль без года остаётся на 29, апрель — 30, январь — 31", () => {
    expect(birthdayDaysInMonth(1)).toBe(31);
    expect(birthdayDaysInMonth(2)).toBe(29);
    expect(birthdayDaysInMonth(4)).toBe(30);
    expect(birthdayDaysInMonth(13)).toBe(0);
  });

  it("29 февраля — настоящая дата, 30 февраля и 31 апреля — нет (AD-29)", () => {
    expect(isBirthdayValue({ day: 29, month: 2 })).toBe(true);
    expect(isBirthdayValue({ day: 30, month: 2 })).toBe(false);
    expect(isBirthdayValue({ day: 31, month: 4 })).toBe(false);
    expect(isBirthdayValue({ day: 0, month: 5 })).toBe(false);
    expect(isBirthdayValue(null)).toBe(false);
  });
});

describe("BirthdayPicker (web): поле", () => {
  it("без значения показывает пустую подпись и доступное имя поля", async () => {
    const { container, render } = mounted();
    await render(<BirthdayPicker {...props()} />);

    const trigger = byTestId(container, "birthday-trigger") as HTMLElement;
    expect(trigger.tagName).toBe("BUTTON");
    expect(trigger.textContent).toContain("Выбрать");
    expect(trigger.getAttribute("aria-label")).toBe("День рождения: Выбрать");
    expect(container.textContent).toContain("День рождения");
  });

  it("сохранённое значение показывает фразой из formatValue", async () => {
    const { container, render } = mounted();
    await render(<BirthdayPicker {...props({ value: { day: 29, month: 2 } })} />);

    const trigger = byTestId(container, "birthday-trigger") as HTMLElement;
    expect(trigger.textContent).toContain("29 февраль");
    expect(trigger.getAttribute("aria-label")).toBe("День рождения: 29 февраль");
  });

  it("ошибка заменяет подсказку, связана с кнопкой и читается как alert", async () => {
    const { container, render } = mounted();
    await render(
      <BirthdayPicker
        {...props({ error: "Проверьте день и месяц", hint: "Друзья увидят ДР" })}
      />,
    );

    const trigger = byTestId(container, "birthday-trigger") as HTMLElement;
    const describedBy = trigger.getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    const description = document.getElementById(describedBy as string);
    expect(description?.textContent).toBe("Проверьте день и месяц");
    expect(description?.getAttribute("role")).toBe("alert");
    expect(container.textContent).not.toContain("Друзья увидят ДР");
  });
});

describe("BirthdayPicker (web): слой выбора", () => {
  it("открывается по нажатию: 12 месяцев, дней без месяца нет", async () => {
    const { container, render } = mounted();
    await render(<BirthdayPicker {...props()} />);
    await openLayer(container);

    expect(document.querySelectorAll("[data-testid^='birthday-month-']")).toHaveLength(12);
    expect(document.querySelectorAll("[data-testid^='birthday-day-']")).toHaveLength(0);
    expect(document.body.textContent).toContain("Сначала выберите месяц");
    const monthsGroup = document.querySelector("[aria-label='Месяц']");
    expect(monthsGroup?.getAttribute("role")).toBe("radiogroup");
  });

  it("февраль предлагает 29 дней, апрель — 30, январь — 31", async () => {
    const { container, render } = mounted();
    await render(<BirthdayPicker {...props()} />);
    await openLayer(container);

    await press(byTestId(document.body, "birthday-month-2"));
    expect(byTestId(document.body, "birthday-day-29")).not.toBeNull();
    expect(byTestId(document.body, "birthday-day-30")).toBeNull();

    await press(byTestId(document.body, "birthday-month-4"));
    expect(byTestId(document.body, "birthday-day-30")).not.toBeNull();
    expect(byTestId(document.body, "birthday-day-31")).toBeNull();
  });

  it("29 февраля можно выбрать и подтвердить", async () => {
    const onChange = vi.fn();
    const { container, render } = mounted();
    await render(<BirthdayPicker {...props({ onChange })} />);
    await openLayer(container);

    await press(byTestId(document.body, "birthday-month-2"));
    await press(byTestId(document.body, "birthday-day-29"));
    expect(onChange).not.toHaveBeenCalled();

    await press(byTestId(document.body, "birthday-done"));
    await settle();
    expect(onChange).toHaveBeenCalledWith({ day: 29, month: 2 });
    expect(document.querySelector("[role='dialog']")).toBeNull();
  });

  it("«Готово» заблокировано, пока не выбраны и месяц, и день", async () => {
    const { container, render } = mounted();
    await render(<BirthdayPicker {...props()} />);
    await openLayer(container);

    const done = byTestId(document.body, "birthday-done") as HTMLButtonElement;
    expect(done.disabled).toBe(true);

    await press(byTestId(document.body, "birthday-month-11"));
    expect((byTestId(document.body, "birthday-done") as HTMLButtonElement).disabled).toBe(true);

    await press(byTestId(document.body, "birthday-day-14"));
    expect((byTestId(document.body, "birthday-done") as HTMLButtonElement).disabled).toBe(false);
  });

  it("смена месяца сбрасывает день, которого в нём нет", async () => {
    const { container, render } = mounted();
    await render(<BirthdayPicker {...props({ value: { day: 31, month: 1 } })} />);
    await openLayer(container);

    expect(
      (byTestId(document.body, "birthday-day-31") as HTMLElement).getAttribute("aria-checked"),
    ).toBe("true");

    await press(byTestId(document.body, "birthday-month-2"));
    expect(byTestId(document.body, "birthday-day-29")?.getAttribute("aria-checked")).toBe("false");
    expect((byTestId(document.body, "birthday-done") as HTMLButtonElement).disabled).toBe(true);
  });

  it("«Очистить» есть только у сохранённого значения и зовёт onChange(null)", async () => {
    const onChange = vi.fn();
    const { container, render } = mounted();
    await render(<BirthdayPicker {...props({ value: { day: 14, month: 11 }, onChange })} />);

    await openLayer(container);
    const clear = byTestId(document.body, "birthday-clear");
    expect(clear).not.toBeNull();
    await press(clear);
    await settle();

    expect(onChange).toHaveBeenCalledWith(null);
    expect(document.querySelector("[role='dialog']")).toBeNull();
  });

  it("у пустого поля действия «Очистить» нет", async () => {
    const { container, render } = mounted();
    await render(<BirthdayPicker {...props()} />);
    await openLayer(container);

    expect(byTestId(document.body, "birthday-clear")).toBeNull();
  });

  it("крестик закрывает слой, не меняя сохранённое значение", async () => {
    const onChange = vi.fn();
    const { container, render } = mounted();
    await render(<BirthdayPicker {...props({ value: { day: 3, month: 5 }, onChange })} />);
    await openLayer(container);

    const close = document.querySelector("[aria-label='Закрыть']");
    await press(close);
    await settle();

    expect(onChange).not.toHaveBeenCalled();
    expect(document.querySelector("[role='dialog']")).toBeNull();
  });

  it("Enter на чипе месяца выбирает его, как мышь", async () => {
    const { container, render } = mounted();
    await render(<BirthdayPicker {...props()} />);
    await openLayer(container);

    expect(document.querySelectorAll("[data-testid^='birthday-day-']")).toHaveLength(0);
    await pressKey(byTestId(document.body, "birthday-month-2"), "Enter");

    expect(byTestId(document.body, "birthday-month-2")?.getAttribute("aria-checked")).toBe("true");
    expect(document.querySelectorAll("[data-testid^='birthday-day-']")).toHaveLength(29);
  });
});
