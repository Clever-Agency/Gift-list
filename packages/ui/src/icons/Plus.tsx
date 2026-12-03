import type { JSX, SVGProps } from "react";

export type PlusIconProps = Omit<SVGProps<SVGSVGElement>, "color"> & {
  size?: number;
  color?: string;
  testID?: string;
};

/**
 * Lucide `Plus` for the web and the DOM-based tests — the «+» of `AddCard`.
 * The native twin is `Plus.native.tsx`.
 */
export function Plus({
  size = 24,
  color = "currentColor",
  testID,
  ...rest
}: PlusIconProps): JSX.Element {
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
      <path d="M5 12h14" stroke={color} />
      <path d="M12 5v14" stroke={color} />
    </svg>
  );
}

Plus.displayName = "Plus";
