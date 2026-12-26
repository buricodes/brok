import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn.ts';

const SIZES = {
  usual: 'min-h-32 px-8',
  narrow: 'min-h-32 px-4',
  tall: 'min-h-40 px-8',
};

interface WordButtonProps extends ComponentProps<'button'> {
  size?: keyof typeof SIZES;
}

export function WordButton({ size = 'usual', className = 'text-nav', ...rest }: WordButtonProps) {
  return (
    <button
      type="button"
      className={cn(
        'rounded-button font-medium whitespace-nowrap hover:text-brightest',
        SIZES[size],
        className,
      )}
      {...rest}
    />
  );
}
