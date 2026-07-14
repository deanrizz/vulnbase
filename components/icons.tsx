import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

const base = {
  width: 16,
  height: 16,
  viewBox: "0 0 16 16",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function FeedIcon(props: IconProps) {
  return (
    <svg {...base} strokeWidth={1.4} {...props}>
      <rect x="1" y="1" width="6" height="6" rx="1" />
      <rect x="9" y="1" width="6" height="6" rx="1" />
      <rect x="1" y="9" width="6" height="6" rx="1" />
      <rect x="9" y="9" width="6" height="6" rx="1" />
    </svg>
  );
}

export function WriteupsIcon(props: IconProps) {
  return (
    <svg {...base} strokeWidth={1.4} {...props}>
      <rect x="2" y="1" width="12" height="14" rx="1" />
      <line x1="4.5" y1="5" x2="11.5" y2="5" strokeWidth={1.2} />
      <line x1="4.5" y1="8" x2="11.5" y2="8" strokeWidth={1.2} />
      <line x1="4.5" y1="11" x2="9" y2="11" strokeWidth={1.2} />
    </svg>
  );
}

export function WatchlistIcon(props: IconProps) {
  return (
    <svg {...base} strokeWidth={1.4} {...props}>
      <circle cx="8" cy="8" r="6.5" />
      <circle cx="8" cy="8" r="2.2" />
    </svg>
  );
}

export function TrackedIcon(props: IconProps) {
  return (
    <svg {...base} strokeWidth={1.4} {...props}>
      <rect x="1.5" y="2" width="13" height="12" rx="1" />
      <path d="M4 6.5L6.5 9L12 3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SettingsIcon(props: IconProps) {
  return (
    <svg {...base} strokeWidth={1.4} {...props}>
      <circle cx="8" cy="8" r="5.2" />
      <circle cx="8" cy="8" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function ExternalLinkIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M6.5 3.5h-3a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-3" />
      <path d="M9.5 2.5h4v4M13.25 2.75 7.5 8.5" />
    </svg>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M3 8.5 6.2 11.5 13 4.5" />
    </svg>
  );
}

export function ChevronLeftIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M10 3 5 8l5 5" />
    </svg>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M8 2.5v11M2.5 8h11" />
    </svg>
  );
}

export function RadarIcon(props: IconProps) {
  return (
    <svg
      width={40}
      height={40}
      viewBox="0 0 40 40"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      {...props}
    >
      <circle cx="20" cy="20" r="17" />
      <circle cx="20" cy="20" r="11" />
      <circle cx="20" cy="20" r="5" />
      <path d="M20 20 34 9" strokeLinecap="round" />
    </svg>
  );
}

export function SunIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="8" cy="8" r="3.25" />
      <path d="M8 1.5v1.75M8 12.75v1.75M14.5 8h-1.75M3.25 8H1.5M12.36 3.64l-1.24 1.24M4.88 11.12l-1.24 1.24M12.36 12.36l-1.24-1.24M4.88 4.88 3.64 3.64" />
    </svg>
  );
}

export function MoonIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M13.5 9.5A6 6 0 1 1 6.5 2.5a5 5 0 0 0 7 7Z" />
    </svg>
  );
}

export function MenuIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M2 4.5h12M2 8h12M2 11.5h12" />
    </svg>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
    </svg>
  );
}

export function PencilIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M10.5 2.5 13.5 5.5 5 14H2v-3Z" />
      <path d="M9 4 12 7" />
    </svg>
  );
}

export function TrashIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M2.5 4.5h11M6 4.5V2.5h4v2M6.5 7.5v4.5M9.5 7.5v4.5" />
      <path d="M3.5 4.5 4 13a1 1 0 0 0 1 .9h6a1 1 0 0 0 1-.9l.5-8.5" />
    </svg>
  );
}

export function LogoutIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M6.5 2H3.5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" />
      <path d="M14 8H6.5M11.5 5l2.5 3-2.5 3" />
    </svg>
  );
}

export function UserIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="8" cy="5.5" r="2.5" />
      <path d="M2.5 13.5a5.5 5.5 0 0 1 11 0" />
    </svg>
  );
}

export function ListIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="2.25" cy="4" r="1" fill="currentColor" stroke="none" />
      <path d="M5.5 4h9" />
      <circle cx="2.25" cy="8" r="1" fill="currentColor" stroke="none" />
      <path d="M5.5 8h9" />
      <circle cx="2.25" cy="12" r="1" fill="currentColor" stroke="none" />
      <path d="M5.5 12h9" />
    </svg>
  );
}
