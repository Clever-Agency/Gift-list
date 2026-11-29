import { themed, type IconProps } from "@tamagui/helpers-icon";
import { memo, type JSX } from "react";
import { Path, Svg, type SvgProps } from "react-native-svg";

/**
 * The Lucide `ChevronRight` glyph for the phone — the «opens another page» mark
 * of a settings row. The web twin in `ChevronRight.tsx` avoids pulling
 * `react-native-svg` into the browser bundle.
 */
const ThemedChevronRight = themed(
  memo(function ChevronRightGlyph(props: IconProps) {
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
        <Path d="m9 18 6-6-6-6" stroke={color} />
      </Svg>
    );
  }),
);

export function ChevronRight(props: IconProps): JSX.Element {
  return <ThemedChevronRight accessible={false} {...props} />;
}

ChevronRight.displayName = "ChevronRight";
