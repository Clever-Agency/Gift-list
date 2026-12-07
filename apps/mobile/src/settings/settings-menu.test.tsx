// @vitest-environment happy-dom
import { ringInset } from "@gift-list/ui";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SettingsMenu, type SettingsMenuItem } from "./settings-menu";

/**
 * Хаб настроек (CLE-152/П4.5, D-72): строки-пункты с шевроном, настоящие
 * ссылки на вебе, destructive «Выйти» последней строкой после разделителя,
 * карточка с отступом `ringInset` (кольцо фокуса не срезается, §1) и без
 * подчёркивания у ссылки (§12).
 */
const handlers = {
  personal: vi.fn(),
  support: vi.fn(),
  signOut: vi.fn(),
};

const items: SettingsMenuItem[] = [
  {
    key: "personal",
    label: "Личные данные",
    href: "/settings/personal",
    onPress: handlers.personal,
  },
  {
    key: "support",
    label: "Написать в техподдержку",
    external: true,
    onPress: handlers.support,
  },
  {
    key: "sign-out",
    label: "Выйти",
    destructive: true,
    onPress: handlers.signOut,
  },
];

let root: Root;
let container: HTMLElement;

async function mount(next: SettingsMenuItem[] = items) {
  await act(async () => {
    root.render(<SettingsMenu items={next} />);
  });
}

function row(key: string): HTMLElement {
  const node = container.querySelector<HTMLElement>(`[data-testid="settings-menu-${key}"]`);
  expect(node, `строка «${key}»`).not.toBeNull();
  return node as HTMLElement;
}

async function press(key: string) {
  await act(async () => {
    row(key).dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

describe("меню настроек", () => {
  it("строки идут в переданном порядке, подпись и подсказка видны", async () => {
    await mount([
      { key: "a", label: "Личные данные", hint: "Имя, ник, email" },
      { key: "b", label: "Выйти", destructive: true },
    ]);

    expect(
      Array.from(container.querySelectorAll('[data-testid^="settings-menu-"]')).map(
        (node) => node.getAttribute("data-testid"),
      ),
    ).toEqual(["settings-menu-a", "settings-menu-b"]);
    expect(row("a").textContent).toContain("Личные данные");
    expect(row("a").textContent).toContain("Имя, ник, email");
  });

  it("строка с href — настоящая ссылка без подчёркивания; нажатие отдаёт обработчику", async () => {
    await mount();

    const link = row("personal");
    expect(link.tagName).toBe("A");
    expect(link.getAttribute("href")).toBe("/settings/personal");
    expect(getComputedStyle(link).textDecorationLine).toBe("none");

    await press("personal");
    expect(handlers.personal).toHaveBeenCalledTimes(1);
  });

  it("внешняя строка — ссылка по роли, но не адрес страницы", async () => {
    await mount();

    expect(row("support").tagName).not.toBe("A");
    expect(row("support").getAttribute("role")).toBe("link");
  });

  it("шеврон у страниц, у destructive строки его нет, и она отделена линией", async () => {
    await mount();

    expect(row("personal").querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    expect(row("support").querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    expect(row("sign-out").querySelector("svg")).toBeNull();
    expect(getComputedStyle(row("sign-out")).borderTopWidth).toBe("1px");
    expect(getComputedStyle(row("sign-out")).borderBottomWidth).toBe("0px");
  });

  it("недоступная строка остаётся на месте, объявляется и не нажимается", async () => {
    await mount(
      items.map(function disableSignOut(item) {
        return item.key === "sign-out" ? { ...item, disabled: true } : item;
      }),
    );

    expect(row("sign-out").getAttribute("aria-disabled")).toBe("true");
    await press("sign-out");
    expect(handlers.signOut).not.toHaveBeenCalled();
  });

  it("карточка не срезает кольцо фокуса: внутренний отступ ringInset", async () => {
    await mount();

    const card = container.querySelector<HTMLElement>('[data-testid="settings-menu"]');
    expect(getComputedStyle(card as HTMLElement).paddingTop).toBe(`${ringInset}px`);
  });
});
