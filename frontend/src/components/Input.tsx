import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn.ts';

export function Input({ className, ...rest }: ComponentProps<'input'>) {
  return (
    <input
      type="text"
      autoComplete="off"
      className={cn(
        'h-34 min-w-0 rounded-field border-0 bg-field px-11 py-0 text-option text-text shadow-field outline-none',
        'placeholder:text-dim focus:shadow-field-focus',
        className,
      )}
      {...rest}
    />
  );
}
