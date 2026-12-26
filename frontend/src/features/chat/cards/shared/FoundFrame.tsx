import type { ReactNode } from 'react';

interface FoundFrameProps {
  isNew?: boolean;
  children: ReactNode;
}

export const FoundFrame = ({ isNew, children }: FoundFrameProps) => (
  <div
    data-new={isNew || undefined}
    className="card-buttons group/found still-card @container my-14 max-w-found pt-10 pb-2 text-card"
  >
    {children}
  </div>
);
