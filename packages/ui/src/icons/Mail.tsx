import type { JSX, SVGProps } from "react";

export type MailIconProps = Omit<SVGProps<SVGSVGElement>, "color"> & {
  size?: number;
  color?: string;
  testID?: string;
};

/**
 * Lucide `Mail` for the web and the DOM-based tests — the «unread» envelope of
 * `NotificationRow`. The native twin is `Mail.native.tsx`.
 */
export function Mail({
  size = 24,
  color = "currentColor",
  testID,
  ...rest
}: MailIconProps): JSX.Element {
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
      <rect width="20" height="16" x="2" y="4" rx="2" stroke={color} />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" stroke={color} />
    </svg>
  );
}

Mail.displayName = "Mail";
