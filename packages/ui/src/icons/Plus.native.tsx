import { themed, type IconProps } from "@tamagui/helpers-icon";
import { memo, type JSX } from "react";
import { Path, Svg, type SvgProps } from "react-native-svg";

/**
 * The Lucide `Plus` glyph for the phone — the «+» of `AddCard`. The web twin in
 * `Plus.tsx` avoids pulling `react-native-svg` into the browser bundle.
 */
const ThemedPlus = themed(
  memo(function PlusGlyph(props: IconProps) {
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
        <Path d="M5 12h14" stroke={color} />
        <Path d="M12 5v14" stroke={color} />
      </Svg>
    );
  }),
);

export function Plus(props: IconProps): JSX.Element {
  return <ThemedPlus accessible={false} {...props} />;
}

Plus.displayName = "Plus";
