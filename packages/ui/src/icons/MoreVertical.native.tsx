import { themed, type IconProps } from "@tamagui/helpers-icon";
import { memo, type JSX } from "react";
import { Circle, Svg, type SvgProps } from "react-native-svg";

/**
 * The Lucide `EllipsisVertical` glyph for the phone — the «⋮» of `OverflowMenu`.
 * The web twin in `MoreVertical.tsx` avoids pulling `react-native-svg` into the
 * browser bundle.
 */
const ThemedMoreVertical = themed(
  memo(function MoreVerticalGlyph(props: IconProps) {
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
        <Circle cx="12" cy="12" r="1" stroke={color} />
        <Circle cx="12" cy="5" r="1" stroke={color} />
        <Circle cx="12" cy="19" r="1" stroke={color} />
      </Svg>
    );
  }),
);

export function MoreVertical(props: IconProps): JSX.Element {
  return <ThemedMoreVertical accessible={false} {...props} />;
}

MoreVertical.displayName = "MoreVertical";
