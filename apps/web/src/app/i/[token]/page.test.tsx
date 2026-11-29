import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createGiftListConfig, GiftListProvider } from "@gift-list/ui";

const { notFound, redirect, getInvitePage, buildInviteMetadata, getBrandName } = vi.hoisted(
  () => ({
    notFound: vi.fn(),
    redirect: vi.fn(),
    getInvitePage: vi.fn(),
    buildInviteMetadata: vi.fn(),
    getBrandName: vi.fn(() => "WishMoon"),
  }),
);

vi.mock("next/navigation", () => ({ notFound, redirect }));
vi.mock("@/lib/env", () => ({ getBrandName }));
vi.mock("./invite-page", () => ({ getInvitePage, buildInviteMetadata }));

import InvitePreviewPage from "./page";

const config = createGiftListConfig({
  body: "var(--font-sans)",
  heading: "var(--font-heading)",
});

const params = Promise.resolve({ token: "tok-1" });
const searchParams = Promise.resolve({});

beforeEach(() => {
  notFound.mockReset();
  redirect.mockReset();
  getInvitePage.mockReset();
  buildInviteMetadata.mockReset();
  // Next's real `notFound()` throws and stops the segment; the tests do the same.
  notFound.mockImplementation(() => {
    throw new Error("NEXT_HTTP_ERROR_FALLBACK;404");
  });
});

/**
 * The declarations of the Tamagui style sheet that the tag with `data-testid` carries.
 * The page test renders a string (there is no DOM), so a style is read the way
 * `packages/ui` reads it in `test-utils`: from the atomic classes the component got
 * and the rules Tamagui emitted for them in the server HTML.
 */
function declarationsOf(html: string, testID: string): Array<{ property: string; value: string }> {
  const at = html.indexOf(`data-testid="${testID}"`);
  expect(at, `data-testid="${testID}"`).toBeGreaterThan(-1);
  const tagStart = html.lastIndexOf("<", at);
  const tag = html.slice(tagStart, html.indexOf(">", at) + 1);
  const classes = (/\bclass="([^"]*)"/.exec(tag)?.[1] ?? "").split(/\s+/).filter(Boolean);
  const sheet = Array.from(html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g))
    .map(function cssOfStyle(one) {
      return one[1];
    })
    .join("\n");
  const declarations: Array<{ property: string; value: string }> = [];
  for (const name of classes) {
    const ruleStart = sheet.indexOf(`.${name}{`);
    if (ruleStart === -1) continue;
    const body = sheet.slice(ruleStart + name.length + 2, sheet.indexOf("}", ruleStart));
    for (const [, property, value] of body.matchAll(/([\w-]+):([^;]+)/g)) {
      declarations.push({ property, value: value.trim() });
    }
  }
  return declarations;
}

describe("app/i/[token]/page.tsx", () => {
  it("calls notFound() for a closed gate instead of rendering a 200 page", async () => {
    getInvitePage.mockResolvedValue({ locale: "ru", view: { kind: "not_found" } });

    await expect(InvitePreviewPage({ params, searchParams })).rejects.toThrow(
      "NEXT_HTTP_ERROR_FALLBACK;404",
    );
    expect(notFound).toHaveBeenCalledTimes(1);
    expect(redirect).not.toHaveBeenCalled();
  });

  it("still redirects a signed-in visitor into the app invite screen", async () => {
    getInvitePage.mockResolvedValue({ locale: "ru", view: { kind: "redirect", to: "/invite/tok-1" } });

    await InvitePreviewPage({ params, searchParams });

    expect(redirect).toHaveBeenCalledWith("/invite/tok-1");
    expect(notFound).not.toHaveBeenCalled();
  });

  it("renders the skip link before the header action and the main landmark (CLE-105)", async () => {
    getInvitePage.mockResolvedValue({
      locale: "ru",
      view: {
        kind: "invite",
        inviter: { displayName: "Сергей Петров", nick: "sergey" },
        to: "/invite/tok-1",
      },
    });

    const element = await InvitePreviewPage({ params, searchParams });
    const html = renderToString(<GiftListProvider config={config}>{element}</GiftListProvider>);

    expect(html).toContain("Перейти к содержимому");
    expect(html.match(/aria-level="1"/g) ?? []).toHaveLength(1);
    expect(html.indexOf('href="#main-content"')).toBeLessThan(
      html.indexOf('href="/login?next=/invite/tok-1"'),
    );
    expect(html.indexOf('href="#main-content"')).toBeLessThan(html.indexOf("<main"));
    expect(html.match(/<main/g)).toHaveLength(1);
    expect(html).toContain('id="main-content"');
    expect(html).toContain('tabindex="-1"');
  });

  it("шапка /i: бренд слева, «Войти» справа и полоса на всю ширину окна (D-84 п. 25)", async () => {
    getInvitePage.mockResolvedValue({
      locale: "ru",
      view: {
        kind: "invite",
        inviter: { displayName: "Сергей Петров", nick: "sergey" },
        to: "/invite/tok-1",
      },
    });

    const element = await InvitePreviewPage({ params, searchParams });
    const html = renderToString(<GiftListProvider config={config}>{element}</GiftListProvider>);

    // The bar is the page-wide row, not a `Column`: a capped, centred column moved
    // the action away from the right edge of a wide window.
    const header = declarationsOf(html, "invite-header");
    expect(header).toContainEqual({ property: "width", value: "100%" });
    expect(header).toContainEqual({ property: "justify-content", value: "space-between" });
    expect(header).toContainEqual({ property: "align-items", value: "center" });
    expect(header).toContainEqual({
      property: "padding-inline",
      value: "var(--t-space-page-gutter)",
    });
    expect(header.map((one) => one.property)).not.toContain("max-width");

    // The brand is the first item of the row and the sign-in is the last one.
    const brandAt = html.indexOf("WishMoon");
    const signInAt = html.indexOf('href="/login?next=/invite/tok-1"');
    expect(brandAt).toBeGreaterThan(-1);
    expect(signInAt).toBeGreaterThan(brandAt);
    expect(signInAt).toBeLessThan(html.indexOf("<main"));
  });

  it("у ссылок-кнопок /i нет подчёркивания и цвета браузерной ссылки (D-84 п. 25)", async () => {
    getInvitePage.mockResolvedValue({
      locale: "ru",
      view: {
        kind: "invite",
        inviter: { displayName: "Сергей Петров", nick: "sergey" },
        to: "/invite/tok-1",
      },
    });

    const element = await InvitePreviewPage({ params, searchParams });
    const html = renderToString(<GiftListProvider config={config}>{element}</GiftListProvider>);

    const signIn = declarationsOf(html, "invite-header-sign-in");
    expect(signIn).toContainEqual({ property: "text-decoration-line", value: "none" });
    expect(signIn).toContainEqual({ property: "color", value: "inherit" });
  });
});
