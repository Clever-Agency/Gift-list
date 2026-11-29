import type { JSX, SVGProps } from "react";

export type ChevronRightIconProps = Omit<SVGProps<SVGSVGElement>, "color"> & {
  size?: number;
  color?: string;
  testID?: string;
};

/**
 * Lucide `ChevronRight` for the web and the DOM-based tests — the «opens another
 * page» mark of a settings row (`EXPERIENCE.md` → Настройки). It is decorative:
 * the row itself carries the link name, so the glyph is `aria-hidden` and never a
 * second caption. The native twin is `ChevronRight.native.tsx`.
 */
export function ChevronRight({
  size = 24,
  color = "currentColor",
  testID,
  ...rest
}: ChevronRightIconProps): JSX.Element {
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
      <path d="m9 18 6-6-6-6" stroke={color} />
    </svg>
  );
}

ChevronRight.displayName = "ChevronRight";
