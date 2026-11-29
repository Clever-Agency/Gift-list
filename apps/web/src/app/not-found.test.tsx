// @vitest-environment node
// Story 10.3 (D-82, docs/ui-rules.md п. 18): the root boundary is the one 404 of
// the admin gate and of every unmatched Next-owned URL. It must be the shared
// `PublicNotFound` shell with the neutral `common.notFound` copy — no admin menu,
// no sign-in form and no hint that the section exists.
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getWebMessages } from "@gift-list/contracts/web-messages";
import { createGiftListConfig, GiftListProvider } from "@gift-list/ui";

const { headers, getBrandName } = vi.hoisted(() => ({
  headers: vi.fn(),
  getBrandName: vi.fn(() => "WishMoon"),
}));

vi.mock("next/headers", () => ({ headers }));
vi.mock("@/lib/env", () => ({ getBrandName }));

import NotFound, { generateMetadata } from "./not-found";

const config = createGiftListConfig({
  body: "var(--font-sans)",
  heading: "var(--font-heading)",
});

async function render(): Promise<string> {
  const element = await NotFound();
  return renderToString(<GiftListProvider config={config}>{element}</GiftListProvider>);
}

function levelOneHeadings(html: string): number {
  return html.match(/aria-level="1"/g)?.length ?? 0;
}

beforeEach(() => {
  headers.mockReset();
  headers.mockResolvedValue(new Headers());
});

describe("app/not-found.tsx: the root 404 of the admin gate", () => {
  it("renders the shared 404 shell with the neutral copy and the way home", async () => {
    const copy = getWebMessages("ru").common.notFound;
    const html = await render();

    expect(copy.title).toBe("Страница не найдена");
    expect(copy.body).toBe("Такой страницы нет. Проверьте ссылку.");
    expect(copy.toHome).toBe("На главную");

    expect(levelOneHeadings(html)).toBe(1);
    expect(html).toContain(copy.title);
    expect(html).toContain(copy.body);
    expect(html).toContain(copy.toHome);
    expect(html).toContain('href="/"');
    // The same public frame and footer as `/l` and `/i`.
    expect(html).toContain('id="main-content"');
    expect(html).toContain('href="#main-content"');
    expect(html).toContain("Написать в техподдержку");
    expect(html).toContain("Сделано с любовью командой cleverAgency");
    expect(html).toContain('role="contentinfo"');
  });

  it("does not hint that the admin section exists", async () => {
    const html = await render();

    expect(html).not.toContain("Разделы админки");
    expect(html).not.toContain("Подборки");
    expect(html).not.toContain("Теги");
    expect(html).not.toContain("Войти");
    expect(html).not.toContain("/admin");
  });

  it("gives the 404 document its own title; Next injects noindex for every 404", async () => {
    const metadata = await generateMetadata();

    expect(metadata.title).toBe("Страница не найдена — WishMoon");
    // The status and `noindex` are framework behaviour, checked live by
    // `apps/web/scripts/verify-public-404-http.mjs`; the boundary only owns the head.
    expect(metadata.robots).toBeUndefined();
  });

  it("keeps ru outside the public link pages, whatever the browser asks for", async () => {
    headers.mockResolvedValue(
      new Headers({ "accept-language": "en-US,en;q=0.9" }),
    );

    const html = await render();

    // The admin is Russian-only and the root layout leaves it at the default
    // locale; only `/l/*` negotiates a language (AD-27).
    expect(html).toContain("Страница не найдена");
    expect(html).not.toContain("Page not found");
  });
});
