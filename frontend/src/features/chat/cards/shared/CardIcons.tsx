import type { ReactNode } from 'react';

interface LinesProps {
  size: number;
  weight: number;
  box?: number;
  className?: string;
  children: ReactNode;
}

const Lines = ({ size, weight, box = 24, className, children }: LinesProps) => (
  <svg
    width={size}
    height={size}
    viewBox={`0 0 ${box} ${box}`}
    fill="none"
    stroke="currentColor"
    strokeWidth={weight}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    {children}
  </svg>
);

export const RemoveIcon = () => (
  <Lines size={13} weight={2.2}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Lines>
);

export const AddIcon = () => (
  <Lines size={16} weight={2}>
    <path d="M12 5v14M5 12h14" />
  </Lines>
);

export const DoneIcon = ({ size, className }: { size: number; className: string }) => (
  <Lines size={size} weight={2} box={16} className={className}>
    <path d="m3.5 8.5 3 3 6-6.5" pathLength="1" strokeDasharray="1" className="animate-card-tick" />
  </Lines>
);

export const PlayIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l10.6-6.8a.8.8 0 0 0 0-1.4L9.2 4.5a.8.8 0 0 0-1.2.7z" />
  </svg>
);
