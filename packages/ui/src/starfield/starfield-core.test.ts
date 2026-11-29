import { describe, expect, it, vi } from "vitest";
import { colors, colorsDark } from "../tokens";
import {
  createStarfield,
  STARFIELD_BACKGROUND_TOKEN,
  STARFIELD_COLOR_TOKENS,
  STARFIELD_DENSITY,
  STARFIELD_FPS,
  STARFIELD_GLOW_MIN_SIZE,
  STARFIELD_INTENSITY,
  STARFIELD_LAYER_COUNT,
  STARFIELD_OPACITY_MAX,
  STARFIELD_OPACITY_MIN,
  STARFIELD_SEED,
  STARFIELD_SIZE_MAX,
  STARFIELD_SIZE_MIN,
  STARFIELD_SPEED_FACTOR,
  STARFIELD_STARS,
  STARFIELD_TILE_HEIGHT,
  STARFIELD_TWINKLE_MAX_MS,
  STARFIELD_TWINKLE_MIN_MS,
  starfieldLayerCounts,
  starfieldMotion,
  starfieldState,
  starfieldTravelMs,
  type StarfieldStarColor,
} from "./starfield-core";

const DEFAULT = createStarfield();
const ROLES = Object.keys(STARFIELD_COLOR_TOKENS) as StarfieldStarColor[];

describe("ядро звёздного фона: генерация по seed (D-87)", () => {
  it("один seed — один и тот же набор звёзд, другой seed — другой", () => {
    expect(createStarfield({ seed: 7 })).toEqual(createStarfield({ seed: 7 }));
    expect(createStarfield({ seed: 7 })).not.toEqual(createStarfield({ seed: 8 }));
    expect(createStarfield()).toEqual(createStarfield({ seed: STARFIELD_SEED }));
  });

  it("не зовёт Math.random: картинка только из seed", () => {
    const random = vi.spyOn(Math, "random");
    createStarfield({ seed: 3 });
    expect(random).not.toHaveBeenCalled();
    random.mockRestore();
  });

  it("по умолчанию 80 звёзд; density меняет их число", () => {
    expect(DEFAULT.totalStars).toBe(STARFIELD_STARS);
    expect(DEFAULT.totalStars).toBe(80);
    expect(createStarfield({ density: "sparse" }).totalStars).toBe(
      Math.round(80 * STARFIELD_DENSITY.sparse),
    );
    expect(createStarfield({ density: "dense" }).totalStars).toBe(
      Math.round(80 * STARFIELD_DENSITY.dense),
    );
  });

  it("позиции — доли плитки, 0 ≤ x, y < 1", () => {
    for (const star of DEFAULT.stars) {
      expect(star.x).toBeGreaterThanOrEqual(0);
      expect(star.x).toBeLessThan(1);
      expect(star.y).toBeGreaterThanOrEqual(0);
      expect(star.y).toBeLessThan(1);
    }
  });

  it("размер 1–3 px с шагом 0,1", () => {
    for (const star of DEFAULT.stars) {
      expect(star.size).toBeGreaterThanOrEqual(STARFIELD_SIZE_MIN);
      expect(star.size).toBeLessThanOrEqual(STARFIELD_SIZE_MAX);
      expect(Math.round(star.size * 10)).toBeCloseTo(star.size * 10, 6);
    }
  });

  it("базовая прозрачность 0,3–0,9; subtle — тише и тоже в своих границах", () => {
    for (const star of DEFAULT.stars) {
      expect(star.opacity).toBeGreaterThanOrEqual(STARFIELD_OPACITY_MIN);
      expect(star.opacity).toBeLessThanOrEqual(STARFIELD_OPACITY_MAX);
    }
    const subtle = createStarfield({ intensity: "subtle" });
    const scale = STARFIELD_INTENSITY.subtle;
    for (const [index, star] of subtle.stars.entries()) {
      expect(star.opacity).toBeLessThanOrEqual(DEFAULT.stars[index]!.opacity);
      expect(star.opacity).toBeGreaterThanOrEqual(STARFIELD_OPACITY_MIN * scale - 0.01);
      expect(star.opacity).toBeLessThanOrEqual(STARFIELD_OPACITY_MAX * scale + 0.01);
    }
  });

  it("мерцание: фаза 0–1 и цикл 2,8–5,6 с шагом 100 мс", () => {
    for (const star of DEFAULT.stars) {
      expect(star.twinklePhase).toBeGreaterThanOrEqual(0);
      expect(star.twinklePhase).toBeLessThan(1);
      expect(star.twinkleMs).toBeGreaterThanOrEqual(STARFIELD_TWINKLE_MIN_MS);
      expect(star.twinkleMs).toBeLessThanOrEqual(STARFIELD_TWINKLE_MAX_MS);
      expect(star.twinkleMs % 100).toBe(0);
    }
    expect(new Set(DEFAULT.stars.map((star) => star.twinklePhase)).size).toBeGreaterThan(60);
  });
});

describe("ядро звёздного фона: три слоя глубины", () => {
  it("ровно три слоя, каждый с звёздами, сумма — все звёзды", () => {
    expect(DEFAULT.layers).toHaveLength(STARFIELD_LAYER_COUNT);
    expect(DEFAULT.layers.map((layer) => layer.index)).toEqual([0, 1, 2]);
    for (const layer of DEFAULT.layers) expect(layer.stars.length).toBeGreaterThan(0);
    expect(DEFAULT.layers.reduce((sum, layer) => sum + layer.stars.length, 0)).toBe(DEFAULT.totalStars);
    expect(DEFAULT.stars).toHaveLength(DEFAULT.totalStars);
  });

  it("слои идут от мелких к крупным: размеры не выходят из полосы слоя", () => {
    for (const layer of DEFAULT.layers) {
      for (const star of layer.stars) {
        expect(star.layer).toBe(layer.index);
        expect(star.size).toBeGreaterThanOrEqual(layer.sizeMin);
        expect(star.size).toBeLessThanOrEqual(layer.sizeMax);
      }
    }
    const averages = DEFAULT.layers.map(
      (layer) => layer.stars.reduce((sum, star) => sum + star.size, 0) / layer.stars.length,
    );
    expect(averages[0]).toBeLessThan(averages[1]!);
    expect(averages[1]).toBeLessThan(averages[2]!);
  });

  it("скорость ≈ размер × 0,25 на кадр, ближний слой быстрее дальнего", () => {
    const speeds = DEFAULT.layers.map((layer) => {
      const average = layer.stars.reduce((sum, star) => sum + star.size, 0) / layer.stars.length;
      expect(layer.speedPxPerSecond).toBeCloseTo(average * STARFIELD_SPEED_FACTOR * STARFIELD_FPS, 1);
      expect(layer.travelMs).toBe(starfieldTravelMs(layer.speedPxPerSecond));
      return layer.speedPxPerSecond;
    });
    expect(speeds[0]).toBeLessThan(speeds[1]!);
    expect(speeds[1]).toBeLessThan(speeds[2]!);
  });

  it("проход плитки: длительность цикла уменьшается со скоростью", () => {
    expect(starfieldTravelMs(15)).toBe(Math.round((STARFIELD_TILE_HEIGHT / 15) * 1000));
    expect(starfieldTravelMs(30)).toBeLessThan(starfieldTravelMs(15));
    for (const layer of DEFAULT.layers) expect(layer.travelMs).toBeGreaterThan(0);
  });

  it("остаток звёзд раздаётся слоям без потерь", () => {
    for (const total of [1, 7, 13, 81, 121]) {
      const counts = starfieldLayerCounts(total);
      expect(counts.reduce((sum, count) => sum + count, 0)).toBe(total);
    }
    expect(starfieldLayerCounts(80)).toEqual([40, 24, 16]);
  });
});

describe("ядро звёздного фона: свечение, цвета и движение", () => {
  it("крупные > 2,2 px светятся, и только они", () => {
    for (const star of DEFAULT.stars) {
      expect(star.glow).toBe(star.size > STARFIELD_GLOW_MIN_SIZE);
    }
    const glowing = DEFAULT.stars.filter((star) => star.glow);
    expect(glowing.length).toBeGreaterThan(0);
    expect(glowing.every((star) => star.layer === 2)).toBe(true);
  });

  it("цвета — роли токенов темы, которые есть в обеих палитрах", () => {
    const used = new Set(DEFAULT.stars.map((star) => star.color));
    for (const color of used) expect(ROLES).toContain(color);
    // Оба тона встречаются: синий и сине-светлый на бумаге, белый и бежевый ночью.
    expect(used.size).toBeGreaterThan(1);
    for (const role of ROLES) {
      expect(colors[role]).toMatch(/^#[0-9A-F]{6}$/i);
      expect(colorsDark[role]).toMatch(/^#[0-9A-F]{6}$/i);
    }
    expect(`${STARFIELD_BACKGROUND_TOKEN}`).toBe("$background-space");
    expect(colors["background-space"]).toBe(colors.background);
    expect(colorsDark["background-space"]).toMatch(/^#[0-9A-F]{6}$/i);
    expect(colorsDark["background-space"]).not.toBe(colorsDark.background);
  });

  it("токены свечения полупрозрачные, но не пустые", () => {
    for (const palette of [colors, colorsDark]) {
      expect(palette["star-glow"]).toMatch(/^rgba\(\d+,\d+,\d+,0\.\d+\)$/);
    }
  });

  it("reduce motion — статичная картинка: ни дрейфа, ни мерцания", () => {
    expect(starfieldMotion(true)).toEqual({ drift: false, twinkle: false });
    expect(starfieldMotion(false)).toEqual({ drift: true, twinkle: true });
  });

  it("скрытая вкладка и фон приложения — пауза, reduce — статика", () => {
    expect(starfieldState({ visible: true, reduceMotion: false })).toBe("running");
    expect(starfieldState({ visible: false, reduceMotion: false })).toBe("paused");
    expect(starfieldState({ visible: true, reduceMotion: true })).toBe("static");
    expect(starfieldState({ visible: false, reduceMotion: true })).toBe("static");
  });
});
