// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { NavTabs, type NavTabItem } from "./nav-tabs";
import { createMount, declarationsFor, stateValues } from "./test-utils";

const mounted = createMount();

const items: NavTabItem[] = [
  { key: "friends", label: "Друзья", count: 3, href: "/community/friends" },
  { key: "following", label: "Я подписан", count: 1, href: "/community/following" },
  { key: "followers", label: "Мои подписчики", count: 2, href: "/community/followers" },
  { key: "requests", label: "Запросы", count: 4, href: "/community/requests" },
  { key: "search", label: "Поиск", href: "/community/search" },
];

function link(container: HTMLElement, label: string): HTMLElement {
  const node = Array.from(container.querySelectorAll<HTMLElement>("a")).find(
    (one) => one.textContent?.startsWith(label),
  );
  expect(node, `ссылка «${label}»`).not.toBeNull();
  return node as HTMLElement;
}

describe("NavTabs", () => {
  it("каждый пункт — настоящая ссылка со своим адресом", async () => {
    const { container, render } = mounted();
    await render(<NavTabs label="Разделы сообщества" items={items} activeKey="friends" />);

    expect(container.querySelector("nav")?.getAttribute("aria-label")).toBe("Разделы сообщества");
    const anchors = Array.from(container.querySelectorAll("a"));
    expect(anchors.map((one) => one.getAttribute("href"))).toEqual(
      items.map((one) => one.href),
    );
  });

  it("aria-current=page только у активного пункта", async () => {
    const { container, render } = mounted();
    await render(<NavTabs label="Разделы сообщества" items={items} activeKey="requests" />);

    expect(link(container, "Запросы").getAttribute("aria-current")).toBe("page");
    expect(link(container, "Друзья").getAttribute("aria-current")).toBeNull();
    expect(container.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
  });

  it("активная — заливка muted и вес 600, без нижней полосы", async () => {
    const { container, render } = mounted();
    await render(<NavTabs label="Разделы сообщества" items={items} activeKey="friends" />);

    const active = link(container, "Друзья");
    expect(declarationsFor(active, "background-color").map((one) => one.value)).toContain(
      "var(--muted)",
    );
    expect(
      declarationsFor(active, "border-bottom-width")
        .map((one) => one.value)
        .filter((value) => value !== "0px"),
    ).toEqual([]);
    const label = active.children[0] as Element;
    expect(label.textContent).toBe("Друзья");
    expect(declarationsFor(label, "font-weight").map((one) => one.value)).toContain("600");

    const resting = link(container, "Поиск");
    expect(stateValues(resting, "hover", "background-color")).toEqual(["var(--muted)"]);
  });

  it("счётчик (N) стоит справа от подписи в одной строке", async () => {
    const { container, render } = mounted();
    await render(<NavTabs label="Разделы сообщества" items={items} activeKey="friends" />);

    const friends = link(container, "Друзья");
    // The label and its count are direct children of the same flex row.
    expect(friends.children).toHaveLength(2);
    expect(friends.children[0].textContent).toBe("Друзья");
    expect(friends.children[1].textContent).toBe("(3)");
    expect(declarationsFor(friends, "flex-direction").map((one) => one.value)).toContain("row");
    expect(friends.textContent).toBe("Друзья(3)");

    // «Поиск» has no count: it shows only the label.
    expect(link(container, "Поиск").children).toHaveLength(1);
  });

  it("пункт не ниже 44 px и держит кольцо фокуса", async () => {
    const { container, render } = mounted();
    await render(<NavTabs label="Разделы сообщества" items={items} activeKey="friends" />);

    const active = link(container, "Друзья");
    expect(declarationsFor(active, "min-height").map((one) => one.value)).toContain(
      "var(--t-size-touch-target)",
    );
    expect(declarationsFor(active, "outline-width").map((one) => one.value)).toContain("2px");
    expect(declarationsFor(active, "outline-offset").map((one) => one.value)).toContain("2px");
  });
});
