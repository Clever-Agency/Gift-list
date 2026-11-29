import { themed, type IconProps } from "@tamagui/helpers-icon";
import { memo, type JSX } from "react";
import { Path, Rect, Svg, type SvgProps } from "react-native-svg";

/**
 * The Lucide `Lock` glyph for the phone — the «Забронировано» overlay of a photo.
 * The web twin in `Lock.tsx` avoids pulling `react-native-svg` into the browser
 * bundle.
 */
const ThemedLock = themed(
  memo(function LockGlyph(props: IconProps) {
    const { color = "black", size = 24, ...otherProps } = props as SvgProps & {
      color?: string;
      size?: number;
    };
    return (
      <Svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        {...otherProps}
      >
        <Rect width="18" height="11" x="3" y="11" rx="2" ry="2" stroke={color} />
        <Path d="M7 11V7a5 5 0 0 1 10 0v4" stroke={color} />
      </Svg>
    );
  }),
);

export function Lock(props: IconProps): JSX.Element {
  return <ThemedLock accessible={false} {...props} />;
}

Lock.displayName = "Lock";
