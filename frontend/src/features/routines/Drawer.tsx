import type { PropsWithChildren } from 'react';
import { cn } from '@/lib/cn.ts';

export function Drawer({ isOpen, children }: PropsWithChildren<{ isOpen: boolean }>) {
  return (
    <div
      className={cn(
        'grid',
        isOpen ? 'drawer-open-motion grid-rows-[1fr] opacity-100' : 'drawer-motion grid-rows-[0fr] opacity-0',
      )}
    >
      <div
        inert={!isOpen}
        className={cn(
          'min-h-0 overflow-hidden',
          isOpen ? 'visible' : 'invisible transition-[visibility] delay-180 duration-0',
        )}
      >
        {children}
      </div>
    </div>
  );
}
