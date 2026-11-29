// @vitest-environment happy-dom
import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The phone runtime is not available in `vitest`: `react-native` is Flow source
 * the bundler never sees here. The two platform modules are replaced before the
 * component loads, as `focus-ring.native.test.ts` reads the props a phone would
 * receive. The mocks record what the component asks for — the views it renders
 * and the Reanimated work it schedules — so the test checks the wiring of the
 * UI thread animation, not a run on a device.
 */
const harness = vi.hoisted(() => {
  const state = {
    /** Props of every `View`/`Animated.View`, without children. */
    views: [] as Record<string, unknown>[],
    /** Shared values, in creation order: one drift and three twinkle per layer. */
    shared: [] as { value: number }[],
    timings: [] as { to: number; duration?: number; easing?: unknown }[],
    repeats: [] as { animation: { to: number }; count: number; reverse: boolean }[],
    cancelled: [] as unknown[],
    appListeners: [] as ((next: string) => void)[],
    removed: 0,
    reduce: false,
    appState: { currentState: "active" as string | null },
    dimensions: { width: 390, height: 844, scale: 3, fontScale: 1 },
  };

  function reset() {
    state.views = [];
    state.shared = [];
    state.timings = [];
    state.repeats = [];
    state.cancelled = [];
    state.appListeners = [];
    state.removed = 0;
    state.reduce = false;
    state.appState.currentState = "active";
    state.dimensions = { width: 390, height: 844, scale: 3, fontScale: 1 };
  }

  return { state, reset };
});

vi.mock("react-native", () => {
  const { state } = harness;

  function View({ children, ...props }: { children?: unknown } & Record<string, unknown>) {
    state.views.push(props);
    return children ?? null;
  }

  View.displayName = "View";

  return {
    View,
    StyleSheet: { create: (styles: unknown) => styles },
    AppState: {
      get currentState() {
        return state.appState.currentState;
      },
      addEventListener(_type: string, listener: (next: string) => void) {
        state.appListeners.push(listener);
        return {
          remove() {
            state.removed += 1;
          },
        };
      },
    },
    useWindowDimensions() {
      return state.dimensions;
    },
  };
});

vi.mock("react-native-reanimated", () => {
  const { state } = harness;

  function useSharedValue(initial: number) {
    const value = { value: initial };
    state.shared.push(value);
    return value;
  }

  function useAnimatedStyle(factory: () => Record<string, unknown>) {
    return factory();
  }

  function withTiming(to: number, config: { duration?: number; easing?: unknown } = {}) {
    state.timings.push({ to, ...config });
    return { to, ...config };
  }

  function withRepeat(animation: { to: number }, count: number, reverse: boolean) {
    state.repeats.push({ animation, count, reverse });
    return { animation, count, reverse };
  }

  function cancelAnimation(value: unknown) {
    state.cancelled.push(value);
  }

  function useReducedMotion() {
    return state.reduce;
  }

  function identity(value: number) {
    return value;
  }

  const Easing = { linear: identity, ease: identity, inOut: (fn: unknown) => fn };

  function AnimatedView({ children, ...props }: { children?: unknown } & Record<string, unknown>) {
    state.views.push(props);
    return children ?? null;
  }

  AnimatedView.displayName = "AnimatedView";

  return {
    default: { View: AnimatedView },
    cancelAnimation,
    Easing,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withRepeat,
    withTiming,
  };
});

import { colors } from "../tokens";
import { createMount } from "../test-utils";
import { StarfieldBackground } from "./starfield-background.native";
import { createStarfield, STARFIELD_TILE_HEIGHT } from "./starfield-core";

const mounted = createMount();
const HEIGHT = 844;
const WIDTH = 390;
const TILE_COPIES = Math.ceil(HEIGHT / STARFIELD_TILE_HEIGHT) + 1;

beforeEach(function cleanHarness() {
  harness.reset();
});

type Recorded = Record<string, unknown>;

/** The `style` prop as one flat object: arrays are merged, later parts win. */
function flatten(style: unknown): Record<string, unknown> {
  if (Array.isArray(style)) {
    return style.reduce<Record<string, unknown>>(function merge(all, part) {
      return { ...all, ...flatten(part) };
    }, {});
  }
  return (style ?? {}) as Record<string, unknown>;
}

function recordedByTestID(prefix: string): Recorded[] {
  return harness.state.views.filter(function matches(view) {
    return typeof view.testID === "string" && view.testID.startsWith(prefix);
  });
}

/** The dots: a star view, coloured with `$star` or `$star-warm`, at most 3 px. */
function dots(): Recorded[] {
  return harness.state.views.filter(function isDot(view) {
    const style = flatten(view.style);
    return (
      (style.backgroundColor === colors.star || style.backgroundColor === colors["star-warm"]) &&
      typeof style.width === "number" &&
      style.width <= 3
    );
  });
}

/** The translucent circles behind the stars bigger than 2.2 px. */
function halos(): Recorded[] {
  return harness.state.views.filter(function isHalo(view) {
    return flatten(view.style).backgroundColor === colors["star-glow"];
  });
}

describe("StarfieldBackground (native)", () => {
  it("декоративный слой: поверх всего окна, без касаний, скрыт от диктора, подложка токеном", async () => {
    const { render } = mounted();
    await render(<StarfieldBackground />);

    const root = harness.state.views.find(function isRoot(view) {
      return view.testID === "starfield-background";
    });
    expect(root, "корневой слой").toBeDefined();
    expect(root?.accessible).toBe(false);
    expect(root?.accessibilityElementsHidden).toBe(true);
    expect(root?.importantForAccessibility).toBe("no-hide-descendants");

    const style = flatten(root?.style);
    expect(style.position).toBe("absolute");
    expect([style.top, style.right, style.bottom, style.left]).toEqual([0, 0, 0, 0]);
    expect(style.pointerEvents).toBe("none");
    expect(style.backgroundColor).toBe(colors["background-space"]);
    expect(StarfieldBackground.displayName).toBe("StarfieldBackground");
  });

  it("три слоя глубины, каждый дрейфует на плитку 720 px со своей длительностью", async () => {
    const { render } = mounted();
    await render(<StarfieldBackground />);

    const layers = recordedByTestID("starfield-background-layer-");
    expect(layers).toHaveLength(3);

    const field = createStarfield();
    layers.forEach(function checkLayer(layer, index) {
      const style = flatten(layer.style);
      expect(style.height).toBe(TILE_COPIES * STARFIELD_TILE_HEIGHT);
      expect(style.transform).toEqual([{ translateY: 0 }]);
      expect(field.layers[index]?.travelMs).toBeGreaterThan(0);
    });

    const drifts = harness.state.timings.filter(function isDrift(one) {
      return one.to === -STARFIELD_TILE_HEIGHT;
    });
    expect(drifts.map((one) => one.duration)).toEqual(field.layers.map((layer) => layer.travelMs));
    expect(drifts.every((one) => typeof one.easing === "function")).toBe(true);

    const driftRepeats = harness.state.repeats.filter(function isDriftRepeat(one) {
      return one.animation.to === -STARFIELD_TILE_HEIGHT;
    });
    expect(driftRepeats).toHaveLength(3);
    expect(driftRepeats.every((one) => one.count === -1 && one.reverse === false)).toBe(true);
  });

  it("мерцание: три подгруппы на слой, каждая со своей средней длительностью и фазой", async () => {
    const { render } = mounted();
    await render(<StarfieldBackground />);

    const groups = recordedByTestID("starfield-background-twinkle-");
    expect(groups).toHaveLength(9);

    const twinkles = harness.state.timings.filter(function isTwinkle(one) {
      return one.to === 0.55;
    });
    expect(twinkles).toHaveLength(9);
    // A full cycle is both directions of `withRepeat(…, reverse)`: 2.8–5.6 с.
    twinkles.forEach(function checkDuration(one) {
      expect(one.duration).toBeGreaterThanOrEqual(1400);
      expect(one.duration).toBeLessThanOrEqual(2800);
    });
    expect(harness.state.repeats.filter((one) => one.animation.to === 0.55).every((one) => one.reverse)).toBe(true);

    // The start opacity of a group is its phase between 0.55 and 1, so the
    // groups do not blink in sync (the same rule as the web sub-groups).
    groups.forEach(function checkStartOpacity(group) {
      const opacity = flatten(group.style).opacity as number;
      expect(opacity).toBeGreaterThanOrEqual(0.55);
      expect(opacity).toBeLessThanOrEqual(1);
    });
    const starts = new Set(groups.map((group) => flatten(group.style).opacity));
    expect(starts.size).toBeGreaterThan(1);
  });

  it("звёзды 1–3 px из токенов, копии плитки по высоте окна, свечение только у крупных", async () => {
    const { render } = mounted();
    await render(<StarfieldBackground />);

    const field = createStarfield();
    const stars = dots();
    expect(stars).toHaveLength(field.totalStars * TILE_COPIES);
    expect(stars).toHaveLength(80 * TILE_COPIES);

    stars.forEach(function checkStar(star) {
      const style = flatten(star.style);
      const size = style.width as number;
      expect(size).toBeGreaterThanOrEqual(1);
      expect(size).toBeLessThanOrEqual(3);
      expect(style.height).toBe(size);
      expect(style.borderRadius).toBe(size / 2);
      expect(style.opacity as number).toBeGreaterThanOrEqual(0.3);
      expect(style.opacity as number).toBeLessThanOrEqual(0.9);
      expect(style.left as number).toBeGreaterThanOrEqual(-1.5);
      expect(style.left as number).toBeLessThanOrEqual(WIDTH + 1.5);
    });

    // Only the near layer (size > 2.2) glows: 16 stars of 80, in every tile copy.
    const glow = field.stars.filter((star) => star.glow);
    expect(glow).toHaveLength(16);
    expect(halos()).toHaveLength(glow.length * TILE_COPIES);
  });

  it("та же картина из ядра: позиции и размеры звёзд совпадают с seed", async () => {
    const { render } = mounted();
    await render(<StarfieldBackground seed={7} />);

    const field = createStarfield({ seed: 7 });
    const expected = field.stars
      .map(function key(star) {
        const left = star.x * WIDTH - star.size / 2;
        const top = star.y * STARFIELD_TILE_HEIGHT - star.size / 2;
        return `${left.toFixed(2)}|${top.toFixed(2)}|${star.size}`;
      })
      .sort();

    // The first copy of the tile: `top` below one tile height.
    const observed = dots()
      .map(function key(star) {
        const style = flatten(star.style);
        return `${(style.left as number).toFixed(2)}|${(style.top as number).toFixed(2)}|${style.width}`;
      })
      .filter(function firstCopy(one) {
        const top = Number(one.split("|")[1]);
        return top < STARFIELD_TILE_HEIGHT;
      })
      .sort();

    expect(observed).toEqual(expected);
  });

  it("intensity=subtle приглушает поле, density меняет число звёзд", async () => {
    const { render } = mounted();
    await render(<StarfieldBackground density="sparse" intensity="subtle" />);

    // sparse — 40 звёзд; поле не ярче 0.9 × 0.55.
    expect(dots()).toHaveLength(40 * TILE_COPIES);
    dots().forEach(function checkOpacity(dot) {
      expect(flatten(dot.style).opacity as number).toBeLessThanOrEqual(0.5);
    });
  });

  it("«уменьшить движение»: ни одной анимации, смещение 0, прозрачность 1", async () => {
    harness.state.reduce = true;
    const { render } = mounted();
    await render(<StarfieldBackground />);

    expect(harness.state.timings).toEqual([]);
    expect(harness.state.repeats).toEqual([]);

    // Creation order: a drift followed by three twinkle groups, per layer.
    expect(harness.state.shared).toHaveLength(12);
    harness.state.shared.forEach(function checkValue(value, index) {
      const group = index % 4;
      expect(value.value).toBe(group === 0 ? 0 : 1);
    });
    expect(recordedByTestID("starfield-background-layer-")).toHaveLength(3);
  });

  it("проп reduceMotion сильнее системной настройки", async () => {
    harness.state.reduce = false;
    const { render } = mounted();
    await render(<StarfieldBackground reduceMotion />);

    expect(harness.state.timings).toEqual([]);
  });

  it("фон приложения: пауза, возврат — анимация снова, слушатель один", async () => {
    const { render } = mounted();
    await render(<StarfieldBackground />);

    expect(harness.state.appListeners).toHaveLength(1);
    expect(harness.state.timings).toHaveLength(12);
    expect(harness.state.cancelled).toEqual([]);

    await act(async function goToBackground() {
      for (const listener of harness.state.appListeners) listener("background");
    });
    // Twelve values are stopped twice: the cleanup of the running effect and the
    // paused branch itself. Nothing new is scheduled while the app is away.
    expect(harness.state.cancelled).toHaveLength(24);
    expect(harness.state.timings).toHaveLength(12);

    await act(async function goToForeground() {
      for (const listener of harness.state.appListeners) listener("active");
    });
    expect(harness.state.timings).toHaveLength(24);
    expect(harness.state.repeats).toHaveLength(24);
  });

  it("ядро не зовёт Math.random: картина детерминирована", async () => {
    const random = vi.spyOn(Math, "random");
    const { render } = mounted();
    await render(<StarfieldBackground />);

    expect(random).not.toHaveBeenCalled();
    random.mockRestore();
  });
});
