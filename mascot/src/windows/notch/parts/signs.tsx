import type { CSSProperties } from 'react';

export const Dot = ({ color }: { color: string }) => (
  <span className="dot" style={{ '--c': color } as CSSProperties}>
    <i />
    <i />
  </span>
);

export const DoneSign = ({ size = 18 }: { size?: number }) => (
  <span
    className="flex flex-none items-center justify-center rounded-half bg-green"
    style={{ width: size, height: size }}
  >
    <svg width="10" height="10" viewBox="0 0 13 13">
      <path
        d="M2 7l3 3 6-7"
        stroke="#000"
        strokeWidth="2.4"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </span>
);

export const Spinner = ({ size = 13, color = '#ff7fbf' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 18 18">
    <circle cx="9" cy="9" r="7" stroke="#2a2a2e" strokeWidth="2.5" fill="none" />
    <circle
      className="spin"
      cx="9"
      cy="9"
      r="7"
      stroke={color}
      strokeWidth="2.5"
      fill="none"
      strokeLinecap="round"
      strokeDasharray="14 30"
    />
  </svg>
);
