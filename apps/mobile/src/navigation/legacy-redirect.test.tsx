// @vitest-environment happy-dom
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LEGACY_REDIRECTS, legacyRedirectParams, legacyRedirectTarget } from "./legacy-paths";
import { LegacyRedirect } from "./legacy-redirect";
import ProfileRedirect from "../../app/(app)/(tabs)/profile";
import FriendsRedirect from "../../app/(app)/(tabs)/friends";
import SearchRedirect from "../../app/(app)/(tabs)/search";
import FindContactsRedirect from "../../app/(app)/friends/contacts";

/**
 * Story 6.9 / CLE-152/П4.6: every old address stays a route, but the screen it
 * mounts is a redirect to the new one. The query survives, so the email-change
 * letter (`?emailChanged=1`), its stale-link error and the seeded search (`?q=`)
 * arrive where the screens read them now. The Next half of the same list is the
 * web app's `legacy-redirects.test.ts`.
 */
const router = vi.hoisted(() => ({
  redirects: [] as unknown[],
  params: {} as Record<string, string | string[]>,
}));

vi.mock("expo-router", async () => {
  const React = await import("react");
  function Redirect({ href }: { href: unknown }) {
    router.redirects.push(href);
    return React.createElement("span", { "data-redirect": "true" });
  }
  return { Redirect, useLocalSearchParams: () => router.params };
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let container: HTMLDivElement;

beforeEach(function reset() {
  router.redirects = [];
  router.params = {};
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async function cleanup() {
  await act(async () => root.unmount());
  container.remove();
});

async function mount(element: ReactElement) {
  await act(async () => {
    root.render(element);
  });
}

describe("старые адреса приложения (Story 6.9)", () => {
  it("список переводит каждый старый адрес на новый и только на него", () => {
    expect(LEGACY_REDIRECTS).toEqual({
      "/profile": "/settings/personal",
      "/friends": "/community/friends",
      "/friends/contacts": "/community/contacts",
      "/search": "/community/search",
    });
    expect(legacyRedirectTarget("/profile")).toBe("/settings/personal");
  });

  it.each([
    ["/profile", () => <ProfileRedirect />, "/settings/personal"],
    ["/friends", () => <FriendsRedirect />, "/community/friends"],
    ["/search", () => <SearchRedirect />, "/community/search"],
    ["/friends/contacts", () => <FindContactsRedirect />, "/community/contacts"],
  ] as const)("%s ведёт на новый адрес", async (from, screen, destination) => {
    await mount(screen());

    expect(router.redirects).toEqual([{ pathname: destination, params: {} }]);
    expect(legacyRedirectTarget(from)).toBe(destination);
  });

  it("сохраняет ?emailChanged=1 и ?error=… письма смены email", async () => {
    router.params = { emailChanged: "1" };
    await mount(<ProfileRedirect />);

    expect(router.redirects).toEqual([
      { pathname: "/settings/personal", params: { emailChanged: "1" } },
    ]);
  });

  it("сохраняет текст поиска из старой ссылки и берёт первое значение повтора", async () => {
    router.params = { q: ["аня", "anna"] };
    await mount(<SearchRedirect />);

    expect(router.redirects).toEqual([
      { pathname: "/community/search", params: { q: "аня" } },
    ]);
  });

  it("выкидывает пустые параметры и массивы без значения", () => {
    expect(legacyRedirectParams({ emailChanged: "1", error: undefined, q: [] })).toEqual({
      emailChanged: "1",
    });
  });

  it("общий редирект знает свой старый адрес", async () => {
    router.params = { emailChanged: "1", error: "INVALID_TOKEN" };
    await mount(<LegacyRedirect from="/profile" />);

    expect(router.redirects).toEqual([
      {
        pathname: "/settings/personal",
        params: { emailChanged: "1", error: "INVALID_TOKEN" },
      },
    ]);
  });
});
