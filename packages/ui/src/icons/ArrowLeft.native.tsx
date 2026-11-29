import { themed, type IconProps } from "@tamagui/helpers-icon";
import { memo, type JSX } from "react";
import { Path, Svg, type SvgProps } from "react-native-svg";

/**
 * The Lucide `ArrowLeft` glyph for the phone — the «Назад» arrow of a page
 * header. The web twin in `ArrowLeft.tsx` avoids pulling `react-native-svg` into
 * the browser bundle.
 */
const ThemedArrowLeft = themed(
  memo(function ArrowLeftGlyph(props: IconProps) {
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
        <Path d="m12 19-7-7 7-7" stroke={color} />
        <Path d="M19 12H5" stroke={color} />
      </Svg>
    );
  }),
);

export function ArrowLeft(props: IconProps): JSX.Element {
  return <ThemedArrowLeft accessible={false} {...props} />;
}

ArrowLeft.displayName = "ArrowLeft";
