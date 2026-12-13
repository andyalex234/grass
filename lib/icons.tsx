import type { ReactNode } from 'react';

function Icon({ size = 18, stroke = 2, children }: { size?: number; stroke?: number; children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export const GrassMark = ({ size = 22 }: { size?: number }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#237A3F" strokeWidth={2.2} strokeLinecap="round">
    <path d="M4 21c1-6 1-10-1-15" />
    <path d="M10 21c0-7 1-12 4-17" />
    <path d="M16 21c0-5 1-8 5-11" />
  </svg>
);

export const Brand = () => (
  <div className="brand">
    <GrassMark />
    grass
  </div>
);

export const SearchIcon = () => (
  <Icon><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></Icon>
);
export const NewsIcon = () => <Icon><path d="M4 5h16M4 12h16M4 19h10" /></Icon>;
export const CheckIcon = ({ size = 18 }: { size?: number }) => <Icon size={size} stroke={2.4}><path d="m5 12 5 5L20 7" /></Icon>;
export const LeafIcon = () => <Icon><path d="M12 3c-4 4-4 10 0 18 4-8 4-14 0-18Z" /></Icon>;
export const ClockIcon = () => <Icon><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Icon>;
export const TimerIcon = () => <Icon size={14} stroke={2.2}><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M10 2h4" /></Icon>;
export const AlertIcon = () => <Icon size={14} stroke={2.2}><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" /></Icon>;
export const BackIcon = () => <Icon size={16} stroke={2.2}><path d="M15 18 9 12l6-6" /></Icon>;
export const EditIcon = () => <Icon size={14}><path d="M4 20h4L19 9l-4-4L4 16v4Z" /></Icon>;
export const ExternalIcon = () => <Icon size={16}><path d="M7 17 17 7M9 7h8v8" /></Icon>;
export const CopyIcon = () => (
  <Icon size={14}><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></Icon>
);
export const ArrowIcon = () => <Icon size={16}><path d="M5 12h14M13 6l6 6-6 6" /></Icon>;
export const CloseIcon = () => <Icon size={14} stroke={2.4}><path d="M6 6l12 12M18 6 6 18" /></Icon>;
export const GearIcon = () => (
  <Icon size={20}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
  </Icon>
);
