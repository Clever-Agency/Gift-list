import { themed, type IconProps } from "@tamagui/helpers-icon";
import { memo, type JSX } from "react";
import { Path, Svg, type SvgProps } from "react-native-svg";

/**
 * The Lucide `MailOpen` glyph for the phone — the «read» envelope of
 * `NotificationRow`. The web twin in `MailOpen.tsx` avoids pulling
 * `react-native-svg` into the browser bundle.
 */
const ThemedMailOpen = themed(
  memo(function MailOpenGlyph(props: IconProps) {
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
        <Path
          d="M21.2 8.4c.5.38.8.97.8 1.6v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V10a2 2 0 0 1 .8-1.6l8-6a2 2 0 0 1 2.4 0l8 6Z"
          stroke={color}
        />
        <Path d="m22 10-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 10" stroke={color} />
      </Svg>
    );
  }),
);

export function MailOpen(props: IconProps): JSX.Element {
  return <ThemedMailOpen accessible={false} {...props} />;
}

MailOpen.displayName = "MailOpen";
