import type { ReactNode } from 'react';

export const QuietButton = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <button
    type="button"
    onClick={onClick}
    className="press-motion inline-flex h-28 items-center gap-6 rounded-pill px-10 text-detail text-muted hover:bg-fill hover:text-text active:scale-96"
  >
    {children}
  </button>
);
