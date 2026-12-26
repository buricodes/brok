import type { ReactNode } from 'react';
import { cn } from '@/lib/cn.ts';

export const FORM = 'flex items-center gap-10 bg-raised focus-motion focus-within:shadow-field-focus';
export const FIELD = 'h-40 min-w-0 shrink grow-1 border-0 bg-transparent outline-none placeholder:text-dim';

const SIZES = { large: 'rounded-row px-18', small: 'rounded-submit px-13' };

interface SubmitButtonProps {
  size: keyof typeof SIZES;
  isDisabled?: boolean;
  children: ReactNode;
}

export function SubmitButton({ size, isDisabled, children }: SubmitButtonProps) {
  return (
    <button
      type="submit"
      disabled={isDisabled}
      className={cn(
        'group/submit inline-flex min-h-40 flex-none press-motion items-center justify-center gap-7',
        'bg-text text-action font-semibold tracking-control whitespace-nowrap text-page',
        'enabled:hover:bg-brightest enabled:active:scale-96 disabled:cursor-default disabled:bg-text/69',
        SIZES[size],
      )}
    >
      {children}
    </button>
  );
}
