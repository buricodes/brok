import type { ReactNode } from 'react';

const Icon = ({ size, children }: { size: number; children: ReactNode }) => (
  <svg
    width={size}
    height={size}
    viewBox={`0 0 ${size} ${size}`}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

export const ArrowIcon = () => (
  <Icon size={10}>
    <path d="M2 5h6M5.5 2.5 8 5 5.5 7.5" strokeWidth="1.5" />
  </Icon>
);
export const CheckIcon = () => (
  <Icon size={10}>
    <path d="M2 5.3 4.1 7.4 8 2.8" strokeWidth="1.7" />
  </Icon>
);
export const CopyIcon = () => (
  <Icon size={13}>
    <rect x="4" y="4" width="7.5" height="7.5" rx="2" />
    <path d="M8.5 2.2A1.6 1.6 0 0 0 7 1.5H3.2A1.7 1.7 0 0 0 1.5 3.2V7a1.6 1.6 0 0 0 .7 1.5" />
  </Icon>
);
export const SaveIcon = () => (
  <Icon size={13}>
    <path d="M6.5 1.8v6.6M3.8 5.8l2.7 2.7 2.7-2.7M2 10.8h9" />
  </Icon>
);
export const MicrophoneIcon = () => (
  <svg width="11" height="13" viewBox="0 0 11 13" aria-hidden="true">
    <rect x="3.3" y="1" width="4.4" height="7" rx="2.2" fill="currentColor" />
    <path
      d="M1.5 6.3a4 4 0 0 0 8 0M5.5 10.4V12"
      stroke="currentColor"
      strokeWidth="1.3"
      fill="none"
      strokeLinecap="round"
    />
  </svg>
);
