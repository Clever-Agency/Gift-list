// CLE-157 (Story 10.3, D-82): the home of `/admin` is a grid of section tiles.
// Anonymous and USER get Next's own 404; an ADMIN sees real links to the two
// section pages and no active section in the menu.
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createGiftListConfig, GiftListProvider } from "@gift-list/ui";

const { notFound, requireAdmin, getBrandName } = vi.hoisted(() => ({
  notFound: vi.fn(),
  requireAdmin: vi.fn(),
  getBrandName: vi.fn(() => "WishMoon"),
}));

vi.mock("next/navigation", () => ({ notFound }));
vi.mock("@/lib/admin", () => ({ requireAdmin }));
vi.mock("@/lib/env", () => ({ getBrandName }));

import AdminHomePage, { generateMetadata } from "./page";

const config = createGiftListConfig({
  body: "var(--font-sans)",
  heading: "var(--font-heading)",
});

async function renderPage(): Promise<string> {
  const element = await AdminHomePage();
  return renderToString(<GiftListProvider config={config}>{element}</GiftListProvider>);
}

beforeEach(() => {
  notFound.mockReset();
  requireAdmin.mockReset();
  getBrandName.mockReturnValue("WishMoon");
  requireAdmin.mockResolvedValue({ ok: false });
  // Next's real `notFound()` throws and stops the segment.
  notFound.mockImplementation(() => {
    throw new Error("NEXT_HTTP_ERROR_FALLBACK;404");
  });
});

describe("app/admin/page.tsx: the gate", () => {
  it("answers an anonymous visitor with the standard 404", async () => {
    await expect(AdminHomePage()).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");

    expect(notFound).toHaveBeenCalledTimes(1);
  });

  it("answers a USER with the same 404", async () => {
    requireAdmin.mockResolvedValue({ ok: false });

    await expect(AdminHomePage()).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
  });

  it("keeps the page out of search engines", () => {
    expect(generateMetadata()).toEqual({
      title: "Админка — WishMoon",
      robots: { index: false, follow: false },
    });
  });
});

describe("app/admin/page.tsx: the tiles", () => {
  beforeEach(() => {
    requireAdmin.mockResolvedValue({ ok: true, userId: "admin1" });
  });

  it("renders the heading, the navigation name and a grid of two section links", async () => {
    const html = await renderPage();

    expect(html).toContain("Админка");
    expect(html).toContain("Выберите раздел.");
    expect(html).toContain('aria-label="Разделы админки"');
    expect(html).toContain("<ul");
    expect(html).toContain("<li");

    expect(html).toContain('href="/admin/collections"');
    expect(html).toContain('href="/admin/tags"');
    expect(html.indexOf('href="/admin/collections"')).toBeLessThan(
      html.indexOf('href="/admin/tags"'),
    );
  });

  it("explains what each section is for", async () => {
    const html = await renderPage();

    expect(html).toContain("Подборки");
    expect(html).toContain("Создание, правка и публикация подборок идей.");
    expect(html).toContain("Теги");
    expect(html).toContain("Свои теги на модерации и теги каталога.");
  });

  it("renders the tiles as links in a list, not a table", async () => {
    const html = await renderPage();

    expect(html).toContain("<a");
    expect(html).not.toContain("aria-current");
    expect(html).not.toContain("<table");
  });
});
