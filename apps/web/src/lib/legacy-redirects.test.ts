import { describe, expect, it } from "vitest";
import { isNextOwnedPath } from "./spa-paths";
import { LEGACY_REDIRECTS, legacyRedirects } from "./legacy-redirects";

/**
 * Story 6.9 / CLE-152/П4.6: an old address must reach the new one both in the
 * app (`apps/mobile/src/navigation/legacy-redirect.test.tsx`) and on a direct
 * browser visit. This half pins the Next.js list: exact paths only, a temporary
 * redirect, and every destination is an address the SPA owns.
 */
describe("редиректы старых адресов (Story 6.9)", () => {
  it("переводит каждый старый адрес и не трогает новые", () => {
    const targets = Object.fromEntries(
      LEGACY_REDIRECTS.map((redirect) => [redirect.source, redirect.destination]),
    );

    expect(targets).toEqual({
      "/profile": "/settings/personal",
      "/friends": "/community/friends",
      "/friends/contacts": "/community/contacts",
      "/search": "/community/search",
    });
  });

  it("не ловит вложенные адреса и чужие пути", () => {
    const sources = LEGACY_REDIRECTS.map((redirect) => redirect.source);
    for (const source of sources) {
      expect(source).not.toContain(":");
      expect(source).not.toContain("*");
    }
    // Next matches a pattern without a wildcard only on the exact path.
    expect(sources).not.toContain("/settings/personal");
    expect(sources).not.toContain("/community/friends");
  });

  it("отвечает временным редиректом, а не вечным кэшем", () => {
    expect(legacyRedirects().every((redirect) => redirect.permanent === false)).toBe(true);
    expect(legacyRedirects()).toHaveLength(LEGACY_REDIRECTS.length);
  });

  it("ведёт только на адреса, которые обслуживает приложение, а не Next", () => {
    for (const redirect of LEGACY_REDIRECTS) {
      expect(isNextOwnedPath(redirect.destination)).toBe(false);
      // The old address is the SPA's too: if a redirect is ever removed from the
      // config, the shell still opens it instead of Next's 404.
      expect(isNextOwnedPath(redirect.source)).toBe(false);
    }
  });
});
