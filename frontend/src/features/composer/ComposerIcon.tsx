import type { ReactNode } from 'react';

const SHAPES: Record<string, ReactNode> = {
  send: <path d="M12 19V5M5 12l7-7 7 7" />,
  model: <path d="m6 9 6 6 6-6" />,
  mic: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </>
  ),
};

interface ComposerIconProps {
  name: 'send' | 'model' | 'mic';
  className?: string;
}

export const ComposerIcon = ({ name, className }: ComposerIconProps) => (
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

export const PlusIcon = ({ className }: { className: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const StopIcon = ({ className }: { className: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <rect x="7" y="7" width="10" height="10" rx="2.5" />
  </svg>
);
