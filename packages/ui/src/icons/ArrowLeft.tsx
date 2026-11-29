import type { JSX, SVGProps } from "react";

export type ArrowLeftIconProps = Omit<SVGProps<SVGSVGElement>, "color"> & {
  size?: number;
  color?: string;
  testID?: string;
};

/**
 * Lucide `ArrowLeft` for the web and the DOM-based tests — the «Назад» arrow of a
 * page header. The native twin is `ArrowLeft.native.tsx`.
 */
export function ArrowLeft({
  size = 24,
  color = "currentColor",
  testID,
  ...rest
}: ArrowLeftIconProps): JSX.Element {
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
      <path d="m12 19-7-7 7-7" stroke={color} />
      <path d="M19 12H5" stroke={color} />
    </svg>
  );
}

ArrowLeft.displayName = "ArrowLeft";
