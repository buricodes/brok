import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn.ts';

type TextButtonProps = Pick<ComponentProps<'button'>, 'onClick' | 'disabled' | 'children' | 'className'>;

export function TextButton({ className, ...rest }: TextButtonProps) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex min-h-28 flex-none items-center text-detail whitespace-nowrap text-muted hover:text-brightest',
        className,
      )}
      {...rest}
    />
  );
}
