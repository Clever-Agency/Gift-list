import type { StarfieldDensity, StarfieldIntensity } from "./starfield-core";

/**
 * The props of `StarfieldBackground`, shared by the web half
 * (`starfield-background.tsx`) and the phone half
 * (`starfield-background.native.tsx`). The pair is one component, so the public
 * surface lives in one file and neither half imports the other
 * (`DESIGN.md` → Звёздный фон, D-87, CLE-158).
 */
export type StarfieldBackgroundProps = {
  /** Density of the field: `sparse` 40 stars, `normal` 80 (default), `dense` 120. */
  density?: StarfieldDensity;
  /** Fixed picture seed: the same seed draws the same stars on every render. */
  seed?: number;
  /** `subtle` dims the field for form screens; `full` is the regular one. */
  intensity?: StarfieldIntensity;
  /**
   * Forces a still picture. On the web real users get it from
   * `prefers-reduced-motion: reduce`; the prop is the story/test switch there.
   * On a phone it overrides the system setting (`AccessibilityInfo`), which is
   * read when the prop is not passed.
   */
  reduceMotion?: boolean;
  testID?: string;
};
