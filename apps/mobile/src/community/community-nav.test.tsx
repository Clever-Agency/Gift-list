// @vitest-environment happy-dom
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CommunityNav } from "./community-nav";

const navigation = vi.hoisted(() => ({ navigate: vi.fn() }));

vi.mock("expo-router", () => ({ router: navigation }));

vi.mock("use-intl", async () => {
  const { dirname: dir, join: joinPath } = await import("node:path");
  const { fileURLToPath: fileUrl } = await import("node:url");
  const repo = joinPath(dir(fileUrl(import.meta.url)), "../../../..");
  function read(name: string): Record<string, unknown> {
    return JSON.parse(
      readFileSync(joinPath(repo, `packages/contracts/src/i18n/ru/${name}.json`), "utf8"),
    ) as Record<string, unknown>;
  }
  const catalogs = { app: read("app"), common: read("common") };

  function lookup(catalog: unknown, key: string, values?: Record<string, unknown>): string {
    let node = catalog;
    for (const part of key.split(".")) {
      if (typeof node !== "object" || node == null || !(part in node)) return key;
      node = (node as Record<string, unknown>)[part];
    }
    if (typeof node !== "string") return key;
    return node.replace(/\{(\w+)\}/g, (_, name: string) => String(values?.[name] ?? ""));
  }

  function catalogFor(namespace: string): unknown {
    const [head, ...rest] = namespace.split(".");
    const base = head === "common" ? catalogs.common : catalogs.app;
    return rest.reduce<unknown>(
      (node, part) =>
        typeof node === "object" && node !== null
          ? (node as Record<string, unknown>)[part]
          : undefined,
      base,
    );
  }

  return {
    useTranslations:
      (namespace: string) => (key: string, values?: Record<string, unknown>) =>
        lookup(catalogFor(namespace), key, values),
    useLocale: () => "ru",
  };
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const root = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const appMessages = JSON.parse(
  readFileSync(join(root, "packages/contracts/src/i18n/ru/app.json"), "utf8"),
) as { community: Record<string, string> };
const copy = appMessages.community;

let view: Root;
let container: HTMLElement;

async function mount(ui: ReactElement) {
  await act(async () => {
    view.render(ui);
  });
}

function links(): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>("nav a"));
}

function link(label: string): HTMLElement {
  const node = links().find((one) => one.textContent?.startsWith(label));
  expect(node, `ссылка «${label}»`).not.toBeNull();
  return node as HTMLElement;
}

beforeEach(() => {
  vi.resetAllMocks();
  container = document.createElement("div");
  document.body.appendChild(container);
  view = createRoot(container);
});

afterEach(async () => {
  await act(async () => view.unmount());
  container.remove();
});

describe("CommunityNav — ссылки-разделы /community (D-68)", () => {
  it("пять ссылок со своими адресами и подписями из каталога", async () => {
    await mount(<CommunityNav active="friends" />);

    expect(container.querySelector("nav")?.getAttribute("aria-label")).toBe(copy.navLabel);
    expect(links().map((one) => one.getAttribute("href"))).toEqual([
      "/community/friends",
      "/community/following",
      "/community/followers",
      "/community/requests",
      "/community/search",
    ]);
    expect(links().map((one) => one.textContent?.replace(/\s/g, ""))).toEqual([
      "Друзья",
      "Яподписан",
      "Моиподписчики",
      "Запросы",
      "Поиск",
    ]);
  });

  it("активная страница — aria-current=page, и она одна", async () => {
    await mount(<CommunityNav active="requests" />);

    expect(link("Запросы").getAttribute("aria-current")).toBe("page");
    expect(link("Друзья").getAttribute("aria-current")).toBeNull();
    expect(container.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
  });

  it("счётчик стоит справа от подписи и показывает ноль", async () => {
    await mount(<CommunityNav active="friends" counts={{ friends: 3, followers: 0 }} />);

    const friends = link("Друзья");
    expect(friends.children).toHaveLength(2);
    expect(friends.children[0].textContent).toBe(copy.friends);
    expect(friends.children[1].textContent).toBe("(3)");

    expect(link("Мои подписчики").children[1].textContent).toBe("(0)");
  });

  it("неизвестный счётчик не рисуется: пункт — только подпись", async () => {
    await mount(<CommunityNav active="friends" />);

    for (const item of links()) expect(item.children).toHaveLength(1);
    expect(link("Поиск").children[0].textContent).toBe(copy.search);
  });

  it("обычный клик идёт через роутер, Ctrl-клик остаётся браузеру", async () => {
    await mount(<CommunityNav active="friends" />);

    const plain = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
    await act(async () => {
      link("Запросы").dispatchEvent(plain);
    });
    expect(plain.defaultPrevented).toBe(true);
    expect(navigation.navigate).toHaveBeenCalledWith("/community/requests");

    const modified = new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      button: 0,
      ctrlKey: true,
    });
    await act(async () => {
      link("Поиск").dispatchEvent(modified);
    });
    expect(modified.defaultPrevented).toBe(false);
    expect(navigation.navigate).toHaveBeenCalledTimes(1);
  });
});
