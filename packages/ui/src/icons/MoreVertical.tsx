import type { JSX, SVGProps } from "react";

export type MoreVerticalIconProps = Omit<SVGProps<SVGSVGElement>, "color"> & {
  size?: number;
  color?: string;
  testID?: string;
};

/**
 * Lucide `EllipsisVertical` for the web and the DOM-based tests — the «⋮» of
 * `OverflowMenu`. The native twin is `MoreVertical.native.tsx`.
 */
export function MoreVertical({
  size = 24,
  color = "currentColor",
  testID,
  ...rest
}: MoreVerticalIconProps): JSX.Element {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...rest}
      aria-hidden="true"
      focusable="false"
      data-testid={testID}
    >
      <circle cx="12" cy="12" r="1" stroke={color} />
      <circle cx="12" cy="5" r="1" stroke={color} />
      <circle cx="12" cy="19" r="1" stroke={color} />
    </svg>
  );
}

MoreVertical.displayName = "MoreVertical";
