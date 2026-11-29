import { themed, type IconProps } from "@tamagui/helpers-icon";
import { memo, type JSX } from "react";
import { Path, Rect, Svg, type SvgProps } from "react-native-svg";

/**
 * The Lucide `Mail` glyph for the phone — the «unread» envelope of
 * `NotificationRow`. The web twin in `Mail.tsx` avoids pulling `react-native-svg`
 * into the browser bundle.
 */
const ThemedMail = themed(
  memo(function MailGlyph(props: IconProps) {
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
        <Rect width="20" height="16" x="2" y="4" rx="2" stroke={color} />
        <Path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" stroke={color} />
      </Svg>
    );
  }),
);

export function Mail(props: IconProps): JSX.Element {
  return <ThemedMail accessible={false} {...props} />;
}

Mail.displayName = "Mail";
