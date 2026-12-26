import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn.ts';

export function Row({ isOpen, className, ...rest }: ComponentProps<'button'> & { isOpen: boolean }) {
  return (
    <button
      type="button"
      aria-current={isOpen || undefined}
      data-open={isOpen || undefined}
      className={cn(
        'relative flex w-full items-center gap-10 text-start focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-pink-soft sidebar-row-motion active:scale-[0.985] motion-reduce:scale-100!',
        !isOpen && 'hover:bg-fill-faint',
        className,
      )}
      {...rest}
    />
  );
}
