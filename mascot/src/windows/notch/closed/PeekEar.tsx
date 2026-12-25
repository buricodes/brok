import type { ReactNode } from 'react';
import { cn } from '@/lib/cn.ts';
import { openPeek } from '../peek/openPeek.ts';

interface PeekEarProps {
  about: string;
  className?: string;
  children: ReactNode;
}

export const PeekEar = ({ about, className, children }: PeekEarProps) => (
  <span
    data-peek={about}
    className={cn(className)}
    onClick={event => {
      event.stopPropagation();
      openPeek(about);
    }}
  >
    {children}
  </span>
);
