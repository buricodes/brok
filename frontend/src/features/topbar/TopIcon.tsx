import type { ReactNode } from 'react';

const SHAPES: Record<'computer' | 'info' | 'brain', ReactNode> = {
  computer: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6M12 7.5v.5" />
    </>
  ),
  brain: (
    <>
      <circle cx="6" cy="7" r="2.5" />
      <circle cx="18" cy="7" r="2.5" />
      <circle cx="12" cy="18" r="2.5" />
      <path d="M8 8.5l2.5 7.5M16 8.5l-2.5 7.5M8.5 7h7" />
    </>
  ),
};

interface TopIconProps {
  name: keyof typeof SHAPES | 'open';
  className: string;
}

export function TopIcon({ name, className }: TopIconProps) {
  if (name === 'open')
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" className={className}>
        <path d="m6 9 6 6 6-6" />
      </svg>
    );
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {SHAPES[name]}
    </svg>
  );
}
