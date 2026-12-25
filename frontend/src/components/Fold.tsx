import type { PropsWithChildren } from 'react';
import { cn } from '@/lib/cn.ts';

interface FoldProps extends PropsWithChildren {
  isOpen: boolean;
  isKept?: boolean;
}

export function Fold({ isOpen, isKept, children }: FoldProps) {
  return (
    <div
      className={cn(
        'grid',
        isOpen ? 'fold-open-motion grid-rows-[1fr] opacity-100' : 'fold-motion grid-rows-[0fr] opacity-0',
      )}
    >
      <div
        inert={!isOpen}
        className={cn('min-h-0', isOpen ? 'overflow-clip [overflow-clip-margin:4px]' : 'overflow-hidden')}
      >
        {(isOpen || isKept) && children}
      </div>
    </div>
  );
}
