// @vitest-environment happy-dom
import { act, createRef, type ComponentRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { PersonRow } from "./person-row";
import { createMount, declarationsFor, stateValues } from "./test-utils";

const mounted = createMount();

describe("PersonRow", () => {
  it("показывает имя и @ник и ничего больше", async () => {
    const { container, render } = mounted();
    await render(<PersonRow displayName="Алёна" nick="alena" />);

    expect(container.textContent).toContain("Алёна");
    expect(container.textContent).toContain("@alena");
    expect(container.querySelectorAll("img")).toHaveLength(0);
    expect(container.querySelectorAll("button")).toHaveLength(0);
    expect(container.querySelectorAll("a")).toHaveLength(0);
    expect(container.querySelectorAll('[role="link"]')).toHaveLength(0);
  });

  it("v8: аватар 40 с инициалами — декоративный, имя остаётся текстом строки", async () => {
    const { container, render } = mounted();
    await render(<PersonRow displayName="Анна Ковалёва" nick="anna" testID="row" />);

    const avatar = container.querySelector<HTMLElement>("[data-testid='row-avatar']");
    expect(avatar).not.toBeNull();
    expect(avatar?.getAttribute("aria-hidden")).toBe("true");
    expect(avatar?.textContent).toBe("АК");
    // The name and the nick are the visible, readable text of the row.
    expect(container.textContent).toContain("Анна Ковалёва");
    expect(container.textContent).toContain("@anna");
  });

  it("v8: вариант row — без карточки (нет рамки и фона surface)", async () => {
    const { container, render } = mounted();
    await render(<PersonRow displayName="Алёна" nick="alena" variant="row" testID="row" />);

    const row = container.querySelector<HTMLElement>("[data-testid='row']") as HTMLElement;
    const background = declarationsFor(row, "background-color").map((one) => one.value);
    expect(background).toContain("transparent");
    // No frame of the card variant: Tamagui drops the zero width, so the rule is absent.
    expect(declarationsFor(row, "border-top-width").map((one) => one.value)).not.toContain("1px");
  });

  it("с href — ровно одна настоящая ссылка с понятным именем", async () => {
    const onPress = vi.fn();
    const { container, render } = mounted();
    await render(
      <PersonRow
        displayName="Алёна"
        nick="alena"
        pressLabel="Открыть профиль @alena"
        href="/u/alena"
        onPress={onPress}
      />,
    );

    const anchors = container.querySelectorAll("a");
    expect(anchors).toHaveLength(1);
    expect(anchors[0].getAttribute("href")).toBe("/u/alena");
    expect(anchors[0].getAttribute("role")).toBe("link");
    expect(anchors[0].getAttribute("aria-label")).toBe("Открыть профиль @alena");
    expect(anchors[0].textContent).toContain("Алёна");
    expect(anchors[0].textContent).toContain("@alena");
    expect(container.querySelectorAll("a a")).toHaveLength(0);

    await act(async () => {
      anchors[0].dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("отдаёт корень ссылки в ref: так Link asChild прокидывает своё поведение", async () => {
    const ref = createRef<ComponentRef<typeof PersonRow>>();
    const { container, render } = mounted();
    await render(<PersonRow ref={ref} displayName="Алёна" nick="alena" href="/u/alena" />);

    expect(ref.current).toBe(container.querySelector("a"));
  });

  it("чип и ⋮ — рядом со ссылкой, не внутри неё", async () => {
    const { container, render } = mounted();
    await render(
      <PersonRow
        displayName="Алёна"
        nick="alena"
        pressLabel="Открыть профиль: Алёна, @alena, Друзья"
        href="/u/alena"
        chip={<span>Друзья</span>}
        actions={<button type="button">⋮</button>}
      />,
    );

    expect(container.textContent).toContain("Алёна");
    expect(container.textContent).toContain("Друзья");
    expect(container.querySelectorAll("a")).toHaveLength(1);
    // A press on the menu must not open the profile: the button is a sibling.
    expect(container.querySelectorAll("a button")).toHaveLength(0);
    expect(container.querySelector("a")?.getAttribute("aria-label")).toBe(
      "Открыть профиль: Алёна, @alena, Друзья",
    );
  });

  it("кнопка-состояние и ⋮ — рядом со ссылкой, действие идёт первым", async () => {
    const { container, render } = mounted();
    await render(
      <PersonRow
        displayName="Глеб"
        nick="gleb"
        pressLabel="Открыть профиль: Глеб, @gleb, Зовёт в друзья"
        href="/u/gleb"
        chip={<span>Зовёт в друзья</span>}
        action={<button type="button">Принять</button>}
        actions={<button type="button">⋮</button>}
      />,
    );

    const link = container.querySelector("a") as HTMLAnchorElement;
    // The state action and the menu are siblings of the link: a press on either
    // cannot open the profile.
    expect(container.querySelectorAll("a button")).toHaveLength(0);
    expect(link.nextElementSibling?.textContent).toBe("Принять");
    expect(link.nextElementSibling?.nextElementSibling?.textContent).toBe("⋮");
  });

  it("действие и ⋮ не переносятся на новую строку, даже когда имени тесно", async () => {
    const { container, render } = mounted();
    await render(
      <PersonRow
        displayName="Александра-Екатерина Преображенская"
        nick="alexandra_ekaterina"
        href="/u/alexandra_ekaterina"
        pressLabel="Открыть профиль @alexandra_ekaterina"
        action={<button type="button">Принять</button>}
        actions={<button type="button">⋮</button>}
      />,
    );

    const row = container.querySelector("a")?.parentElement as HTMLElement;
    expect(row).toBeInstanceOf(HTMLElement);
    // The row is a single line: the link shrinks, the controls stay on the right.
    expect(declarationsFor(row, "flex-wrap").map((one) => one.value)).not.toContain("wrap");
  });

  it("без href кнопка-состояние и ⋮ тоже стоят рядом с простой строкой", async () => {
    const { container, render } = mounted();
    await render(
      <PersonRow
        displayName="Глеб"
        nick="gleb"
        action={<button type="button">Принять</button>}
        actions={<button type="button">⋮</button>}
      />,
    );

    expect(container.querySelectorAll("a")).toHaveLength(0);
    expect(Array.from(container.querySelectorAll("button")).map((one) => one.textContent)).toEqual([
      "Принять",
      "⋮",
    ]);
  });

  it("без actions ведёт себя как раньше: одна ссылка и никаких кнопок", async () => {
    const { container, render } = mounted();
    await render(
      <PersonRow displayName="Иван" nick="ivan" href="/u/ivan" pressLabel="Открыть профиль @ivan" />,
    );

    expect(container.querySelectorAll("a")).toHaveLength(1);
    expect(container.querySelectorAll("button")).toHaveLength(0);
  });

  /**
   * CLE-129: the row is the «Открыть профиль @ник» link, so it answers the pointer
   * with the `$muted` fill — the page `$background` was invisible on the page — and
   * the fill changes with the `quick` preset. The plain row is not a control.
   */
  it("ссылка-строка: hover muted и плавный переход, у простой строки hover нет", async () => {
    const { container, render } = mounted();
    await render(<PersonRow displayName="Алёна" nick="alena" href="/u/alena" pressLabel="Профиль" />);

    const link = container.querySelector("a") as HTMLElement;
    expect(stateValues(link, "hover", "background-color")).toEqual(["var(--muted)"]);
    expect(link.style.transition).toContain("160ms");

    await render(<PersonRow displayName="Алёна" nick="alena" />);
    const plain = container.querySelector<HTMLElement>("[name='GLPersonRow']") as HTMLElement;
    expect(stateValues(plain, "hover", "background-color")).toEqual([]);
  });
});
