import type { JSX, SVGProps } from "react";

export type MailOpenIconProps = Omit<SVGProps<SVGSVGElement>, "color"> & {
  size?: number;
  color?: string;
  testID?: string;
};

/**
 * Lucide `MailOpen` for the web and the DOM-based tests — the «read» envelope of
 * `NotificationRow`. The native twin is `MailOpen.native.tsx`.
 */
export function MailOpen({
  size = 24,
  color = "currentColor",
  testID,
  ...rest
}: MailOpenIconProps): JSX.Element {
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
      <path
        d="M21.2 8.4c.5.38.8.97.8 1.6v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V10a2 2 0 0 1 .8-1.6l8-6a2 2 0 0 1 2.4 0l8 6Z"
        stroke={color}
      />
      <path d="m22 10-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 10" stroke={color} />
    </svg>
  );
}

MailOpen.displayName = "MailOpen";
