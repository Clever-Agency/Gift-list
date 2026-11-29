import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AppState,
  StyleSheet,
  View,
  useWindowDimensions,
  type AppStateStatus,
  type ViewStyle,
} from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useThemeColor } from "../theme-color";
import type { StarfieldBackgroundProps } from "./starfield-background.types";
import {
  createStarfield,
  starfieldState,
  STARFIELD_BACKGROUND_TOKEN,
  STARFIELD_TILE_HEIGHT,
  type StarfieldLayer,
  type StarfieldStar,
} from "./starfield-core";

export type { StarfieldBackgroundProps } from "./starfield-background.types";

/**
 * `StarfieldBackground`, phone half (`DESIGN.md` → Звёздный фон, D-87, CLE-158).
 *
 * The same picture as the web half, animated by `react-native-reanimated` on
 * the UI thread: each depth layer is an `Animated.View` that drifts up by one
 * tile of 720 px with `withRepeat(withTiming(…, { easing: Easing.linear }))`,
 * and three interleaved sub-groups of the layer breathe with an `opacity`
 * animation. Nothing is computed per frame in JS and the layout is never
 * measured: the layer renders as many copies of the tile as the window needs,
 * so a cycle stays at the speed of `starfield-core` (`docs/ui-rules.md`,
 * rule 24).
 *
 * The field is absolutely positioned behind the content, never takes a press or
 * a focus (`pointerEvents: "none"`, hidden from a screen reader) and paints the
 * `$background-space` backdrop. «Уменьшить движение» (`useReducedMotion`, the
 * OS `AccessibilityInfo` setting) keeps a still picture; when the app goes to
 * the background (`AppState`) the animations are cancelled and resume when it
 * comes back. The `reduceMotion` prop overrides the system setting — it is a
 * story/test switch, as on the web.
 *
 * The web twin is `starfield-background.tsx`; the props of both halves live in
 * `starfield-background.types.ts`. Metro prefers `.native.tsx` on a phone.
 */

/** Matches the web keyframes: the twinkle dips a group to 0.55 of its opacity. */
const TWINKLE_DIP = 0.55;

/** Three interleaved sub-groups per layer, as on the web. */
const TWINKLE_GROUPS = 3;

/** The colours of one theme, read once: a star must never hardcode a colour. */
type StarfieldColors = {
  star: string;
  warm: string;
  glow: string;
  background: string;
};

/** One sub-group of a layer: its stars, its twinkle duration and phase. */
type TwinkleGroup = {
  stars: StarfieldStar[];
  durationMs: number;
  phase: number;
};

/**
 * Splits a layer into interleaved groups, so every group mixes near and far
 * stars instead of taking one contiguous band. The group duration is the mean
 * twinkle of its stars and the phase is the mean of their phases: the start
 * opacity of a group is its phase, so the groups never blink in sync (the same
 * rule as the web sub-groups).
 */
function twinkleGroups(layer: StarfieldLayer): TwinkleGroup[] {
  const buckets: StarfieldStar[][] = Array.from({ length: TWINKLE_GROUPS }, () => []);
  layer.stars.forEach(function assign(star, index) {
    buckets[index % TWINKLE_GROUPS]?.push(star);
  });

  return buckets.map(function groupOf(stars) {
    const count = Math.max(stars.length, 1);
    return {
      stars,
      durationMs: Math.round(stars.reduce((sum, star) => sum + star.twinkleMs, 0) / count),
      phase: stars.reduce((sum, star) => sum + star.twinklePhase, 0) / count,
    };
  });
}

/**
 * `AppState` as a boolean: the animation runs only in the foreground. The
 * listener fires on a state change, not every frame. `AppState.currentState` is
 * read once for the first render; a phone opens the app in `active`.
 */
function useAppActive(): boolean {
  const [active, setActive] = useState(function readInitialState() {
    const state = AppState.currentState;
    return state !== "background" && state !== "inactive";
  });

  useEffect(function watchAppState() {
    function readState(next: AppStateStatus) {
      setActive(next !== "background" && next !== "inactive");
    }
    const subscription = AppState.addEventListener("change", readState);
    return function stopWatching() {
      subscription.remove();
    };
  }, []);

  return active;
}

/**
 * One star: a dot of `size` px in the `$star` or `$star-warm` tone, and a soft
 * `$star-glow` halo for the ones bigger than 2.2 px. React Native has no
 * `box-shadow` for a view, so the halo is a second, larger translucent circle
 * behind the dot — it reads as the same soft glow as the web gradient.
 */
function starViews(
  stars: StarfieldStar[],
  tileCount: number,
  width: number,
  colors: StarfieldColors,
): ReactNode[] {
  const views: ReactNode[] = [];

  for (let tile = 0; tile < tileCount; tile += 1) {
    stars.forEach(function addStar(star, index) {
      const left = star.x * width - star.size / 2;
      const top = (star.y + tile) * STARFIELD_TILE_HEIGHT - star.size / 2;
      const dot: ViewStyle = {
        left,
        top,
        width: star.size,
        height: star.size,
        borderRadius: star.size / 2,
        backgroundColor: star.color === "star-warm" ? colors.warm : colors.star,
        opacity: star.opacity,
      };
      const key = `star-${tile}-${index}`;
      if (!star.glow) {
        views.push(<View key={key} style={[styles.star, dot]} />);
        return;
      }
      const halo = star.size * 4;
      const haloStyle: ViewStyle = {
        left: left + star.size / 2 - halo / 2,
        top: top + star.size / 2 - halo / 2,
        width: halo,
        height: halo,
        borderRadius: halo / 2,
        backgroundColor: colors.glow,
      };
      views.push(
        <Fragment key={key}>
          <View style={[styles.star, haloStyle]} />
          <View style={[styles.star, dot]} />
        </Fragment>,
      );
    });
  }

  return views;
}

/** One twinkle sub-group: its stars, breathing between 0.55 and 1 of opacity. */
type TwinkleGroupProps = {
  group: TwinkleGroup;
  layerIndex: number;
  groupIndex: number;
  width: number;
  tileCount: number;
  running: boolean;
  still: boolean;
  colors: StarfieldColors;
  testID: string;
};

function StarfieldTwinkleGroup({
  group,
  layerIndex,
  groupIndex,
  width,
  tileCount,
  running,
  still,
  colors,
  testID,
}: TwinkleGroupProps) {
  // The phase is the start point of the cycle, so the groups start apart.
  const opacity = useSharedValue(TWINKLE_DIP + (1 - TWINKLE_DIP) * group.phase);

  useEffect(
    function driveTwinkle() {
      if (!running) {
        // Pause freezes the current opacity; «уменьшить движение» is a still field.
        cancelAnimation(opacity);
        if (still) opacity.value = 1;
        return;
      }
      // One half of a twinkle cycle per direction; the reverse pass makes a full cycle.
      const half = Math.max(1, Math.round(group.durationMs / 2));
      opacity.value = withRepeat(
        withTiming(TWINKLE_DIP, { duration: half, easing: Easing.inOut(Easing.ease) }),
        -1,
        true,
      );
      return function stopTwinkle() {
        cancelAnimation(opacity);
      };
    },
    [group.durationMs, opacity, running, still],
  );

  const twinkleStyle = useAnimatedStyle(function twinkleOpacity() {
    return { opacity: opacity.value };
  });

  return (
    <Animated.View
      testID={`${testID}-twinkle-${layerIndex}-${groupIndex}`}
      style={[styles.fill, twinkleStyle]}
    >
      {starViews(group.stars, tileCount, width, colors)}
    </Animated.View>
  );
}

StarfieldTwinkleGroup.displayName = "StarfieldTwinkleGroup";

/** One depth layer: its stars drifting up by a tile at its own speed. */
type StarfieldLayerProps = {
  layer: StarfieldLayer;
  groups: TwinkleGroup[];
  width: number;
  tileCount: number;
  running: boolean;
  still: boolean;
  colors: StarfieldColors;
  testID: string;
};

function StarfieldLayerView({
  layer,
  groups,
  width,
  tileCount,
  running,
  still,
  colors,
  testID,
}: StarfieldLayerProps) {
  const drift = useSharedValue(0);

  useEffect(
    function driveDrift() {
      if (!running) {
        cancelAnimation(drift);
        if (still) drift.value = 0;
        return;
      }
      // A pass over exactly one tile: the next copy lands where the loop restarts,
      // so the seam is invisible and the speed stays in px/s at any window size.
      drift.value = withRepeat(
        withTiming(-STARFIELD_TILE_HEIGHT, { duration: layer.travelMs, easing: Easing.linear }),
        -1,
        false,
      );
      return function stopDrift() {
        cancelAnimation(drift);
      };
    },
    [drift, layer.travelMs, running, still],
  );

  const driftStyle = useAnimatedStyle(function driftTransform() {
    return { transform: [{ translateY: drift.value }] };
  });

  return (
    <Animated.View
      testID={`${testID}-layer-${layer.index}`}
      style={[styles.layer, { height: tileCount * STARFIELD_TILE_HEIGHT }, driftStyle]}
    >
      {groups.map(function renderGroup(group, index) {
        return (
          <StarfieldTwinkleGroup
            key={index}
            group={group}
            layerIndex={layer.index}
            groupIndex={index}
            width={width}
            tileCount={tileCount}
            running={running}
            still={still}
            colors={colors}
            testID={testID}
          />
        );
      })}
    </Animated.View>
  );
}

StarfieldLayerView.displayName = "StarfieldLayerView";

/**
 * The decorative field behind the content of every screen on a phone: the same
 * three depth layers of 1–3 px stars as the web half, drifting up and
 * twinkling on the UI thread. The caller keeps the content above it.
 */
export function StarfieldBackground({
  density = "normal",
  seed,
  intensity = "full",
  reduceMotion,
  testID = "starfield-background",
}: StarfieldBackgroundProps) {
  const systemReduce = useReducedMotion();
  const reduce = reduceMotion ?? systemReduce;
  const appActive = useAppActive();
  const { width, height } = useWindowDimensions();

  const star = useThemeColor("star");
  const starWarm = useThemeColor("star-warm");
  const starGlow = useThemeColor("star-glow");
  // `starfield-core` keeps the `$` of the token; the hook takes the bare name.
  const backgroundToken = STARFIELD_BACKGROUND_TOKEN.slice(1) as "background-space";
  const background = useThemeColor(backgroundToken);

  // One colour object per theme change, so the stars do not re-read the theme.
  const colors = useMemo<StarfieldColors>(
    function readColors() {
      return { star, warm: starWarm, glow: starGlow, background };
    },
    [background, star, starGlow, starWarm],
  );

  const field = useMemo(
    function buildField() {
      return createStarfield({ density, intensity, ...(seed === undefined ? {} : { seed }) });
    },
    [density, intensity, seed],
  );

  const groups = useMemo(
    function buildGroups() {
      return field.layers.map(twinkleGroups);
    },
    [field],
  );

  // The field must cover the window after the full shift of one tile: one copy
  // per screen plus the tile that leaves the top edge.
  const tileCount = Math.max(2, Math.ceil(height / STARFIELD_TILE_HEIGHT) + 1);

  const state = starfieldState({ visible: appActive, reduceMotion: reduce });
  const running = state === "running";
  const still = state === "static";

  return (
    <View
      testID={testID}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.fill, { backgroundColor: colors.background }]}
    >
      {field.layers.map(function renderLayer(layer, index) {
        return (
          <StarfieldLayerView
            key={layer.index}
            layer={layer}
            groups={groups[index] ?? []}
            width={width}
            tileCount={tileCount}
            running={running}
            still={still}
            colors={colors}
            testID={testID}
          />
        );
      })}
    </View>
  );
}

StarfieldBackground.displayName = "StarfieldBackground";

/**
 * `pointerEvents` sits in the style on purpose: the view prop of that name is
 * deprecated in React Native, and the style form works in react-native-web too.
 */
const styles = StyleSheet.create({
  fill: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: "hidden",
    pointerEvents: "none",
  },
  layer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  },
  star: {
    position: "absolute",
  },
});
