import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn.ts';

export function Row({ isOpen, className, ...rest }: ComponentProps<'div'> & { isOpen: boolean }) {
  return (
    <div
      data-open={isOpen || undefined}
      className={cn(
        'relative flex cursor-pointer items-center gap-10 sidebar-row-motion active:scale-[0.985] motion-reduce:scale-100!',
        !isOpen && 'hover:bg-fill-faint',
        className,
      )}
      {...rest}
    />
  );
}
