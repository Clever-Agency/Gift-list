/**
 * The core of `StarfieldBackground` (`DESIGN.md` → App → Звёздный фон, D-87):
 * the stars are generated from a seed, never from `Math.random`, so the server,
 * the browser and a phone draw the same picture and a story does not change
 * between renders.
 *
 * No React and no platform API lives here. The two thin twins,
 * `starfield-background.web.tsx` (CSS keyframes on `transform`/`opacity`) and
 * `starfield-background.native.tsx` (Reanimated on the UI thread), turn this
 * data into animations. Colours are the names of theme tokens (`$star`,
 * `$star-warm`, `$background-space`), so nothing here asks which theme is on.
 *
 * Speeds: `speed ≈ size × 0.25` is the owner's script (t675u) — 0.25 px per
 * frame at 60 fps per px of size, i.e. `size × 15` px per second. A layer moves
 * one tile of `STARFIELD_TILE_HEIGHT` per cycle, so its speed in px/s does not
 * depend on the window height: the wrapper repeats the tile vertically as often
 * as it needs.
 */

/** The base picture: 80 stars (D-87). */
export const STARFIELD_STARS = 80;

/** Depth layers: far (small, slow), middle, near (big, fast). */
export const STARFIELD_LAYER_COUNT = 3;

/** A star is 1–3 px, steps of 0.1 px. */
export const STARFIELD_SIZE_MIN = 1;
export const STARFIELD_SIZE_MAX = 3;
export const STARFIELD_SIZE_STEP = 0.1;

/** `speed ≈ size × 0.25` px per frame (t675u) at 60 fps. */
export const STARFIELD_SPEED_FACTOR = 0.25;
export const STARFIELD_FPS = 60;

/** The resting opacity of a star: 0.3–0.9 (`intensity="subtle"` scales it down). */
export const STARFIELD_OPACITY_MIN = 0.3;
export const STARFIELD_OPACITY_MAX = 0.9;

/** Bigger than this, a star carries a soft glow (D-87): 2.3–3 px stars. */
export const STARFIELD_GLOW_MIN_SIZE = 2.2;

/** One twinkle cycle: 2.8–5.6 s, steps of 100 ms, so the field never blinks in sync. */
export const STARFIELD_TWINKLE_MIN_MS = 2800;
export const STARFIELD_TWINKLE_MAX_MS = 5600;

/**
 * The height of one tile of the field, in CSS px. The wrapper repeats a tile of
 * this height vertically and moves it by its own height per cycle, so a cycle of
 * `travelMs` keeps the speed in px/s on any window and needs no measurement in JS.
 */
export const STARFIELD_TILE_HEIGHT = 720;

/** Fixed default seed: without a `seed` prop the field is the same on every render. */
export const STARFIELD_SEED = 20261129;

/** The `density` prop multiplies the 80-star picture. */
export const STARFIELD_DENSITY = {
  sparse: 0.5,
  normal: 1,
  dense: 1.5,
} as const;

/** The `intensity` prop: form screens take `subtle`, so fields and text stay first. */
export const STARFIELD_INTENSITY = {
  full: 1,
  subtle: 0.55,
} as const;

/**
 * The size band of each depth layer and its share of the stars: 40 / 24 / 16 of
 * 80. The near band starts above `STARFIELD_GLOW_MIN_SIZE`, so every glowing star
 * belongs to the near layer — the glow is read as depth, not as noise.
 */
export const STARFIELD_LAYERS = [
  { sizeMin: 1, sizeMax: 1.6, share: 0.5 },
  { sizeMin: 1.7, sizeMax: 2.2, share: 0.3 },
  { sizeMin: 2.3, sizeMax: 3, share: 0.2 },
] as const;

/** Colour roles are theme token names: `$star` and `$star-warm`. */
export const STARFIELD_COLOR_TOKENS = {
  star: "$star",
  "star-warm": "$star-warm",
} as const;

/** The backdrop of the field: `background-space` (paper on light, night on dark). */
export const STARFIELD_BACKGROUND_TOKEN = "$background-space";

export type StarfieldDensity = keyof typeof STARFIELD_DENSITY;
export type StarfieldIntensity = keyof typeof STARFIELD_INTENSITY;
export type StarfieldStarColor = keyof typeof STARFIELD_COLOR_TOKENS;

/** One star of the field; positions are fractions of a tile, 0 ≤ value < 1. */
export type StarfieldStar = {
  /** Horizontal position, a fraction of the tile width. */
  x: number;
  /** Vertical position at rest, a fraction of the tile height. */
  y: number;
  /** Diameter in px, 1–3 with steps of 0.1. */
  size: number;
  /** Resting opacity: 0.3–0.9 at `intensity="full"`, and × 0.55 at `"subtle"`. */
  opacity: number;
  /** `star-warm` is the second tone: lighter blue on light, beige on dark. */
  color: StarfieldStarColor;
  /** Big stars glow softly: `size > 2.2`. */
  glow: boolean;
  /** Twinkle phase, 0 ≤ phase < 1, so the stars do not blink together. */
  twinklePhase: number;
  /** One full twinkle cycle, ms. */
  twinkleMs: number;
  /** Depth layer, 0 (far) … 2 (near). */
  layer: number;
};

/** One depth layer: its stars and the speed the wrapper animates them with. */
export type StarfieldLayer = {
  index: number;
  stars: StarfieldStar[];
  sizeMin: number;
  sizeMax: number;
  /** Drift speed in px per second: average size × 0.25 px per frame at 60 fps. */
  speedPxPerSecond: number;
  /** One pass over a tile of `STARFIELD_TILE_HEIGHT`, ms. */
  travelMs: number;
};

/** The whole deterministic field. */
export type Starfield = {
  seed: number;
  density: StarfieldDensity;
  intensity: StarfieldIntensity;
  totalStars: number;
  /** The same stars as in `layers`, in one list, for a flat `box-shadow`. */
  stars: StarfieldStar[];
  layers: StarfieldLayer[];
};

export type StarfieldOptions = {
  seed?: number;
  density?: StarfieldDensity;
  intensity?: StarfieldIntensity;
};

/** The reduced-motion rule: `false` means both animations may run. */
export type StarfieldMotion = {
  /** The vertical drift. */
  drift: boolean;
  /** The opacity twinkle. */
  twinkle: boolean;
};

/** `running` — visible and motion allowed; `paused` — hidden tab/app; `static` — reduce. */
export type StarfieldState = "running" | "paused" | "static";

export type StarfieldStateInput = {
  /** The tab is visible (`visibilitychange`) / the app is in the foreground (`AppState`). */
  visible: boolean;
  /** `prefers-reduced-motion: reduce` / `AccessibilityInfo.isReduceMotionEnabled`. */
  reduceMotion: boolean;
};

/** A number rounded to `digits` decimals, so the data is stable and readable. */
function round(value: number, digits: number): number {
  const power = 10 ** digits;
  return Math.round(value * power) / power;
}

/**
 * mulberry32: a tiny deterministic generator. The seed is the whole state, so the
 * same seed gives the same stars on the server, in the browser and on a phone.
 */
function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return function next(): number {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * How many stars each depth layer gets for `total`: the shares of
 * `STARFIELD_LAYERS`, and the remainder goes to the near layer first, then to
 * the middle, so the sum is always exactly `total`.
 */
export function starfieldLayerCounts(total: number): number[] {
  const counts = STARFIELD_LAYERS.map((layer) => Math.floor(total * layer.share));
  let rest = total - counts.reduce((sum, count) => sum + count, 0);
  let index = counts.length - 1;
  while (rest > 0) {
    counts[index] += 1;
    rest -= 1;
    index = index === 0 ? counts.length - 1 : index - 1;
  }
  return counts;
}

/** One pass of a layer over `height` px at `speedPxPerSecond`, ms. */
export function starfieldTravelMs(speedPxPerSecond: number, height = STARFIELD_TILE_HEIGHT): number {
  return Math.round((height / speedPxPerSecond) * 1000);
}

/** `false` (reduce motion) turns both the drift and the twinkle off. */
export function starfieldMotion(reduceMotion: boolean): StarfieldMotion {
  return { drift: !reduceMotion, twinkle: !reduceMotion };
}

/**
 * What the wrapper does right now: a hidden tab or a backgrounded app pauses the
 * animations, and «уменьшить движение» keeps a still picture (`docs/ui-rules.md`,
 * rule 24). Motion wins over visibility: a still picture needs no timer at all.
 */
export function starfieldState({ visible, reduceMotion }: StarfieldStateInput): StarfieldState {
  if (reduceMotion) return "static";
  return visible ? "running" : "paused";
}

/** The deterministic field: stars, three layers, speeds and twinkle parameters. */
export function createStarfield(options: StarfieldOptions = {}): Starfield {
  const seed = options.seed ?? STARFIELD_SEED;
  const density = options.density ?? "normal";
  const intensity = options.intensity ?? "full";
  const next = createRandom(seed);
  const opacityScale = STARFIELD_INTENSITY[intensity];
  const total = Math.round(STARFIELD_STARS * STARFIELD_DENSITY[density]);
  const counts = starfieldLayerCounts(total);
  const layers: StarfieldLayer[] = [];

  for (let index = 0; index < STARFIELD_LAYERS.length; index += 1) {
    const band = STARFIELD_LAYERS[index]!;
    const stars: StarfieldStar[] = [];
    for (let starIndex = 0; starIndex < counts[index]!; starIndex += 1) {
      const size = Math.min(
        STARFIELD_SIZE_MAX,
        Math.max(STARFIELD_SIZE_MIN, round(band.sizeMin + next() * (band.sizeMax - band.sizeMin), 1)),
      );
      const x = round(next(), 4);
      const y = round(next(), 4);
      const opacity = round(
        (STARFIELD_OPACITY_MIN + next() * (STARFIELD_OPACITY_MAX - STARFIELD_OPACITY_MIN)) * opacityScale,
        2,
      );
      const twinklePhase = round(next(), 3);
      const twinkleMs =
        Math.round(
          (STARFIELD_TWINKLE_MIN_MS + next() * (STARFIELD_TWINKLE_MAX_MS - STARFIELD_TWINKLE_MIN_MS)) / 100,
        ) * 100;
      const color: StarfieldStarColor = next() < 0.7 ? "star" : "star-warm";
      stars.push({
        x,
        y,
        size,
        opacity,
        color,
        glow: size > STARFIELD_GLOW_MIN_SIZE,
        twinklePhase,
        twinkleMs,
        layer: index,
      });
    }
    const averageSize = stars.reduce((sum, star) => sum + star.size, 0) / stars.length;
    const speedPxPerSecond = round(averageSize * STARFIELD_SPEED_FACTOR * STARFIELD_FPS, 1);
    layers.push({
      index,
      stars,
      sizeMin: band.sizeMin,
      sizeMax: band.sizeMax,
      speedPxPerSecond,
      travelMs: starfieldTravelMs(speedPxPerSecond),
    });
  }

  return {
    seed,
    density,
    intensity,
    totalStars: layers.reduce((sum, layer) => sum + layer.stars.length, 0),
    stars: layers.flatMap((layer) => layer.stars),
    layers,
  };
}
