import type { ReactNode } from 'react';
import { cn } from '@/lib/cn.ts';

export const FoldingRows = ({ isOpen, children }: { isOpen: boolean; children: ReactNode }) => (
  <div className={cn('grid hidden-list-motion', isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
    <div
      inert={!isOpen}
      className={cn(
        'min-h-0 overflow-hidden',
        isOpen ? 'hidden-rows-open-motion opacity-100' : 'invisible hidden-rows-motion opacity-0',
      )}
    >
      {children}
    </div>
  </div>
);
