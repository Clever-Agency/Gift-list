// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GiftListProvider } from "../provider";
import { colors, colorsDark } from "../tokens";
import { createMount, testConfig } from "../test-utils";
import { StarfieldBackground } from "./starfield-background";
import { createStarfield, STARFIELD_TILE_HEIGHT } from "./starfield-core";

/**
 * The web half of `StarfieldBackground` (CLE-158, П10.2). happy-dom does not
 * animate anything, so the checks are the CSS the component produces and the
 * inline timing it writes: fixed behind the content, presses through, three
 * layers of repeated tiles, only `transform`/`opacity` in the keyframes, a pause
 * on `visibilitychange` and the `prefers-reduced-motion` branch in the styles.
 */

const mounted = createMount();
const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "starfield-background.tsx"),
  "utf8",
);
const field = createStarfield();

/** The hoisted stylesheet of the component (React 19 puts it once per document). */
function stylesheet(): string {
  const style = Array.from(document.querySelectorAll("style")).find((node) =>
    node.textContent?.includes("@keyframes gl-starfield-drift"),
  );
  return style?.textContent ?? "";
}

/** happy-dom reads `visibilityState` as a getter; the test owns it for a while. */
let visibility: DocumentVisibilityState = "visible";
let ownVisibility = false;

function setVisibility(next: DocumentVisibilityState) {
  visibility = next;
  if (!ownVisibility) {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => visibility });
    ownVisibility = true;
  }
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(function resetVisibility() {
  setVisibility("visible");
});

afterEach(function restoreVisibility() {
  if (ownVisibility) {
    delete (document as unknown as Record<string, unknown>).visibilityState;
    ownVisibility = false;
  }
});

function starfield(container: ParentNode): HTMLElement {
  const root = container.querySelector<HTMLElement>("[data-testid='starfield-background']");
  if (!root) throw new Error("The starfield root is not rendered");
  return root;
}

function drifts(container: ParentNode): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>("[data-starfield-drift]"));
}

function twinkles(container: ParentNode): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>("[data-starfield-twinkle]"));
}

/** The token colours a background stack paints with. */
function gradientTokens(image: string): string[] {
  return Array.from(image.matchAll(/color-mix\(in srgb, (\S+) /g), (match) => match[1] ?? "");
}

describe("StarfieldBackground (web)", () => {
  it("декоративный слой: fixed, за контентом, без нажатий и для диктора", async () => {
    const { container, render } = mounted();
    await render(<StarfieldBackground />);

    const root = starfield(container);
    expect(root.getAttribute("aria-hidden")).toBe("true");
    expect(root.style.position).toBe("fixed");
    expect(root.style.pointerEvents).toBe("none");
    expect(root.style.zIndex).toBe("0");
    expect(root.style.top).toBe("0px");
    expect(root.style.right).toBe("0px");
    expect(root.style.bottom).toBe("0px");
    expect(root.style.left).toBe("0px");
    expect(root.style.backgroundColor).toBe(colors["background-space"]);
    // Decoration only: no text, no interactive node, no role.
    expect(root.textContent?.trim()).toBe("");
    expect(root.querySelector("button, a, input")).toBeNull();
  });

  it("три слоя глубины, у каждого своя длительность прохода плитки", async () => {
    const { container, render } = mounted();
    await render(<StarfieldBackground />);

    expect(container.querySelectorAll("[data-starfield-layer]")).toHaveLength(3);
    expect(drifts(container)).toHaveLength(3);
    drifts(container).forEach(function checkDrift(drift, index) {
      expect(drift.style.animationName).toBe("gl-starfield-drift");
      expect(drift.style.animationDuration).toBe(`${field.layers[index]?.travelMs}ms`);
      expect(drift.style.animationTimingFunction).toBe("linear");
      expect(drift.style.animationIterationCount).toBe("infinite");
      // One viewport plus one tile: the loop always covers the window.
      expect(drift.style.height).toBe(`calc(100% + ${STARFIELD_TILE_HEIGHT}px)`);
    });
  });

  it("звёзды — радиальные градиенты цвета токенов, плитка повторяется, мерцание на подгруппах", async () => {
    const { container, render } = mounted();
    await render(<StarfieldBackground />);

    const groups = twinkles(container);
    expect(groups).toHaveLength(3 * 3);
    for (const group of groups) {
      const image = group.style.backgroundImage;
      expect(image).toContain("radial-gradient(circle at");
      // Every colour is one of the two star tokens; nothing is hard-coded.
      const tokens = gradientTokens(image);
      expect(tokens.length).toBeGreaterThan(0);
      expect(tokens.every((token) => token === colors.star || token === colors["star-warm"])).toBe(true);
      expect(image).not.toMatch(/#FFF|#000|rgb\(255/i);
      expect(group.style.backgroundSize).toBe(`100% ${STARFIELD_TILE_HEIGHT}px`);
      expect(group.style.backgroundRepeat).toBe("repeat-y");
      expect(group.style.animationName).toBe("gl-starfield-twinkle");
      const duration = Number(group.style.animationDuration.replace("ms", ""));
      expect(duration).toBeGreaterThanOrEqual(2800);
      expect(duration).toBeLessThanOrEqual(5600);
      expect(group.style.animationDelay.startsWith("-")).toBe(true);
    }
  });

  it("фон следует теме: в тёмной — белые и бежевые звёзды на ночном небе", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <GiftListProvider config={testConfig} theme="dark">
          <StarfieldBackground />
        </GiftListProvider>,
      );
    });

    const layer = starfield(container);
    expect(layer.style.backgroundColor).toBe(colorsDark["background-space"]);
    const tokens = gradientTokens(twinkles(container)[0]?.style.backgroundImage ?? "");
    expect(tokens).toContain(colorsDark.star);
    expect(tokens).toContain(colorsDark["star-warm"]);

    await act(async () => root.unmount());
    container.remove();
  });

  it("движение — только transform и opacity; никакого JS на кадр", async () => {
    const { render } = mounted();
    await render(<StarfieldBackground />);

    const css = stylesheet();
    expect(css).toContain("@keyframes gl-starfield-drift");
    expect(css).toContain(`transform: translate3d(0, -${STARFIELD_TILE_HEIGHT}px, 0)`);
    expect(css).toContain("@keyframes gl-starfield-twinkle");
    expect(css).toContain("opacity:");
    // No layout property and no background-position in an animation.
    expect(css.replace(/@media[^{]*\{[\s\S]*?\}\s*\}/g, "")).not.toMatch(
      /(?:^|[\s{])(?:top|left|width|height|background-position)\s*:/,
    );
    // The words may appear in the comment that explains the absence: only a call counts.
    expect(SOURCE).not.toContain("requestAnimationFrame(");
    expect(SOURCE).not.toContain("setInterval(");
    expect(SOURCE).not.toContain("setTimeout(");
  });

  it("«уменьшить движение»: медиа-запрос гасит анимацию, проп даёт статичную картинку", async () => {
    const { container, render } = mounted();
    await render(<StarfieldBackground reduceMotion />);

    const css = stylesheet();
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain("animation: none !important");

    // The prop is the story/test switch; both kinds of animation are gone.
    for (const element of [...drifts(container), ...twinkles(container)]) {
      expect(element.style.animationName).toBe("");
    }
    // The stars themselves stay: the still picture is the same field.
    expect(twinkles(container)[0]?.style.backgroundImage).toContain("radial-gradient");
  });

  it("скрытая вкладка ставит паузу, возвращение — снова запускает", async () => {
    const { container, render } = mounted();
    await render(<StarfieldBackground />);

    function playStates(): string[] {
      return [...drifts(container), ...twinkles(container)].map((element) => element.style.animationPlayState);
    }

    expect(playStates().every((state) => state === "running")).toBe(true);

    await act(async () => setVisibility("hidden"));
    expect(playStates().every((state) => state === "paused")).toBe(true);

    await act(async () => setVisibility("visible"));
    expect(playStates().every((state) => state === "running")).toBe(true);
  });

  it("одинаковый seed — одинаковое поле, другой seed — другое", async () => {
    const { container, render } = mounted();
    await render(<StarfieldBackground seed={7} />);
    const firstImage = twinkles(container)[0]?.style.backgroundImage;

    await render(<StarfieldBackground seed={7} />);
    expect(twinkles(container)[0]?.style.backgroundImage).toBe(firstImage);

    await render(<StarfieldBackground seed={8} />);
    expect(twinkles(container)[0]?.style.backgroundImage).not.toBe(firstImage);
  });

  it("SSR: первый ответ уже содержит поле и стили, без window и document", () => {
    const html = renderToString(
      <GiftListProvider config={testConfig}>
        <StarfieldBackground />
      </GiftListProvider>,
    );

    expect(html).toContain("@keyframes gl-starfield-drift");
    expect(html).toContain("radial-gradient(circle at");
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("data-starfield-layer=\"2\"");
  });
});