// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { Bell, Users } from "./icons";
import { NotificationRow } from "./notification-row";
import { createMount, stateValues } from "./test-utils";
import { colors } from "./tokens";

const mounted = createMount();

function row(container: HTMLElement): HTMLElement {
  const node = container.querySelector('[role="listitem"]');
  expect(node, "строка уведомления").not.toBeNull();
  return node as HTMLElement;
}

describe("NotificationRow: hover и плавность", () => {
  it("строка с нажатием заливается muted на hover, переход 160 мс", async () => {
    const { container, render } = mounted();
    await render(
      <NotificationRow
        message="Алёна забронировала «Плед»"
        time="2 мин назад"
        unread
        newLabel="Новое"
        icon={<Bell size={20} />}
        onPress={vi.fn()}
      />,
    );

    const press = container.querySelector('[role="button"]') as HTMLElement;
    expect(press).not.toBeNull();
    expect(stateValues(press, "hover", "background-color")).toEqual(["var(--muted)"]);
    expect(press.style.transition).toContain("160ms");
  });

  it("без нажатия строка остаётся подписью: hover-правила нет", async () => {
    const { container, render } = mounted();
    await render(
      <NotificationRow
        message="Алёна забронировала «Плед»"
        time="2 мин назад"
        unread={false}
        newLabel="Новое"
        icon={<Bell size={20} />}
      />,
    );

    expect(container.querySelector('[role="button"]')).toBeNull();
    expect(stateValues(row(container), "hover", "background-color")).toEqual([]);
  });
});

describe("NotificationRow: человек вместо значка", () => {
  it("уведомление о человеке показывает аватар с инициалами, а значок раздела не рисует", async function personAvatar() {
    const { container, render } = mounted();
    await render(
      <NotificationRow
        message="Анна Ковалёва хочет добавить вас в друзья"
        time="Сегодня, 09:15"
        unread
        newLabel="Новое"
        personName="Анна Ковалёва"
        icon={<Users testID="people-glyph" size={20} />}
        testID="row"
      />,
    );

    const avatar = container.querySelector<HTMLElement>("[data-testid='row-avatar']");
    expect(avatar, "аватар человека").not.toBeNull();
    expect(avatar?.textContent).toBe("АК");
    expect(avatar?.getAttribute("aria-hidden")).toBe("true");
    expect(container.querySelector("[data-testid='people-glyph']")).toBeNull();
  });

  it.each([
    ["Анна Ковалёва", "АК"],
    ["Аня", "А"],
    ["  ольга   ли ", "ОЛ"],
  ])("инициалы из имени «%s» — «%s»", async function initials(name, expected) {
    const { container, render } = mounted();
    await render(
      <NotificationRow message="Напоминание" time="Сегодня" unread newLabel="Новое" personName={name} testID="row" />,
    );

    expect(container.querySelector<HTMLElement>("[data-testid='row-avatar']")?.textContent).toBe(expected);
  });

  it("имя без букв (эмодзи) даёт иконку человека, а не пустой кружок", async function noLetters() {
    const { container, render } = mounted();
    await render(
      <NotificationRow message="😀 хочет добавить вас в друзья" time="Сегодня" unread newLabel="Новое" personName="😀" testID="row" />,
    );

    const avatar = container.querySelector<HTMLElement>("[data-testid='row-avatar']") as HTMLElement;
    expect(avatar.textContent).toBe("");
    expect(avatar.querySelector("svg")).not.toBeNull();
  });

  it("без человека остаётся значок раздела", async function glyph() {
    const { container, render } = mounted();
    await render(
      <NotificationRow
        message="Срок брони «Плед» истёк"
        time="Сегодня"
        unread={false}
        newLabel="Новое"
        icon={<Bell testID="bell-glyph" size={20} />}
        testID="row"
      />,
    );

    expect(container.querySelector("[data-testid='row-avatar']")).toBeNull();
    expect(container.querySelector("[data-testid='bell-glyph']")).not.toBeNull();
  });
});

describe("NotificationRow: конверт прочтения", () => {
  it("непрочитанное — закрытый конверт primary, скрытый от диктора", async function closedEnvelope() {
    const { container, render } = mounted();
    await render(
      <NotificationRow
        message="Анна Ковалёва хочет добавить вас в друзья"
        time="Сегодня, 09:15"
        unread
        newLabel="Новое"
        personName="Анна Ковалёва"
        testID="row"
      />,
    );

    const envelope = container.querySelector<HTMLElement>("[data-testid='row-envelope-unread']");
    expect(envelope, "закрытый конверт").not.toBeNull();
    expect(container.querySelector("[data-testid='row-envelope-read']")).toBeNull();
    expect(envelope?.getAttribute("aria-hidden")).toBe("true");
    const glyph = envelope?.querySelector("svg");
    expect(glyph?.getAttribute("aria-hidden")).toBe("true");
    expect(glyph?.getAttribute("width")).toBe("16");
    expect(glyph?.getAttribute("stroke")).toBe(colors.primary);
    // Закрытый конверт — `Mail`: прямоугольник письма, а не только створки.
    expect(envelope?.querySelector("rect")).not.toBeNull();
  });

  it("прочитанное — открытый конверт muted-foreground, без слова «Новое»", async function openEnvelope() {
    const { container, render } = mounted();
    await render(
      <NotificationRow
        message="Анна Ковалёва приняла запрос в друзья"
        time="Вчера, 18:02"
        unread={false}
        newLabel="Новое"
        personName="Анна Ковалёва"
        testID="row"
      />,
    );

    const envelope = container.querySelector<HTMLElement>("[data-testid='row-envelope-read']");
    expect(envelope, "открытый конверт").not.toBeNull();
    expect(container.querySelector("[data-testid='row-envelope-unread']")).toBeNull();
    const glyph = envelope?.querySelector("svg");
    expect(glyph?.getAttribute("stroke")).toBe(colors["muted-foreground"]);
    // Открытый конверт — `MailOpen`: контур без прямоугольника письма.
    expect(envelope?.querySelector("rect")).toBeNull();
    const label = container.querySelector('[role="group"]')?.getAttribute("aria-label") ?? "";
    expect(label.startsWith("Новое")).toBe(false);
    expect(label).toContain("Анна Ковалёва приняла запрос в друзья");
  });

  it("индикатор не нажимается: нет роли кнопки и обработчика, «Новое» остаётся в подписи", async function noPress() {
    const onPress = vi.fn();
    const { container, render } = mounted();
    await render(
      <NotificationRow
        message="Анна Ковалёва хочет добавить вас в друзья"
        time="Сегодня, 09:15"
        unread
        newLabel="Новое"
        personName="Анна Ковалёва"
        onPress={onPress}
        testID="row"
      />,
    );

    const envelope = container.querySelector<HTMLElement>("[data-testid='row-envelope-unread']");
    expect(envelope?.getAttribute("role")).toBeNull();
    expect(envelope?.closest('[role="button"]')).toBeNull();
    envelope?.click();
    expect(onPress).not.toHaveBeenCalled();
    const label = container.querySelector('[role="button"]')?.getAttribute("aria-label") ?? "";
    expect(label.startsWith("Новое")).toBe(true);
    expect(label).toContain("Анна Ковалёва хочет добавить вас в друзья");
  });
});
