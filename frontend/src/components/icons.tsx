import type { SVGProps } from "react";

/**
 * One cohesive, single-weight (1.75px stroke) icon set for SafeLink's chrome
 * - bottom nav, telemetry, map legend, empty-state actions. All icons use
 * `currentColor` so they inherit the existing terracotta-active / warm-grey-
 * inactive text color classes already used everywhere else in the app.
 */
type IconProps = SVGProps<SVGSVGElement>;

const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function IconMesh(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M3 12h3.5l2-6 3.5 15 2.5-11 1.5 2H21" />
    </svg>
  );
}

export function IconMap(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 21s-6.5-5.7-6.5-11a6.5 6.5 0 0 1 13 0c0 5.3-6.5 11-6.5 11Z" />
      <circle cx="12" cy="10" r="2.25" />
    </svg>
  );
}

export function IconReport(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 3.5h6v2H9zM8.5 11h7M8.5 14.5h4.5" />
    </svg>
  );
}

export function IconCourier(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="2.5" y="8" width="11" height="8" rx="1.25" />
      <path d="M13.5 11h3.4l3.1 3v2h-6.5" />
      <circle cx="6.5" cy="18" r="1.6" />
      <circle cx="16" cy="18" r="1.6" />
    </svg>
  );
}

export function IconAdmin(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 3.5 5 6v5.5c0 4.6 3 7.9 7 9 4-1.1 7-4.4 7-9V6l-7-2.5Z" />
      <path d="M9.25 12 11 13.75 15 10" />
    </svg>
  );
}

export function IconLock(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="5.5" y="10.5" width="13" height="9" rx="1.75" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

export function IconLocation(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 21s-6.5-5.7-6.5-11a6.5 6.5 0 0 1 13 0c0 5.3-6.5 11-6.5 11Z" />
      <circle cx="12" cy="10" r="2.25" />
    </svg>
  );
}

export function IconRetry(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3" />
      <path d="M18 3.5v3.5h-3.5M6 20.5V17h3.5" />
    </svg>
  );
}

export function IconClock(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  );
}

export function IconUsers(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="9" cy="8.5" r="3" />
      <path d="M3.5 19.5c0-3 2.5-5 5.5-5s5.5 2 5.5 5" />
      <path d="M15.5 6.2a3 3 0 0 1 0 5.8M19 19c0-2.3-1.7-4.1-3.8-4.8" />
    </svg>
  );
}

export function IconSignal(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 18v-3M9 18v-6M14 18V9M19 18V5" />
    </svg>
  );
}

export function IconShieldCheck(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 3.5 5 6v5.5c0 4.6 3 7.9 7 9 4-1.1 7-4.4 7-9V6l-7-2.5Z" />
      <path d="M9.25 12 11 13.75 15 10" />
    </svg>
  );
}

export function IconQr(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1" />
      <rect x="14" y="3.5" width="6.5" height="6.5" rx="1" />
      <rect x="3.5" y="14" width="6.5" height="6.5" rx="1" />
      <path d="M14 15h3v3h-3zM19.5 14.5v2.5M14 19.5h2.5M19.5 19.5v.01" />
    </svg>
  );
}

export function IconDiagnostics(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M3 12h3.5l2-6 3.5 15 2.5-11 1.5 2H21" />
      <circle cx="18.5" cy="6" r="2" />
    </svg>
  );
}

export function IconSparkles(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M11 3.5 12.3 7l3.5 1.3L12.3 9.6 11 13.1 9.7 9.6 6.2 8.3 9.7 7Z" />
      <path d="M18 14.5 18.75 16.5 20.75 17.25 18.75 18 18 20 17.25 18 15.25 17.25 17.25 16.5Z" />
    </svg>
  );
}
