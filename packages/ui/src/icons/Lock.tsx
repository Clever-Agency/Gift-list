import type { JSX, SVGProps } from "react";

export type LockIconProps = Omit<SVGProps<SVGSVGElement>, "color"> & {
  size?: number;
  color?: string;
  testID?: string;
};

/**
 * Lucide `Lock` for the web and the DOM-based tests — the «Забронировано»
 * overlay of a photo (`PhotoOverlay`). The native twin is `Lock.native.tsx`.
 */
export function Lock({
  size = 24,
  color = "currentColor",
  testID,
  ...rest
}: LockIconProps): JSX.Element {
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
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" stroke={color} />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" stroke={color} />
    </svg>
  );
}

Lock.displayName = "Lock";
