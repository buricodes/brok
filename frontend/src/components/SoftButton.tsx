import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn.ts';

const LOOKS = {
  soft: 'bg-fill enabled:hover:bg-fill-strong',
  primary: 'bg-text text-page enabled:hover:bg-brightest',
  chosen: 'bg-pink text-white enabled:hover:bg-pink-hover',
  ghost: 'bg-transparent text-muted enabled:hover:text-brightest',
};

export interface SoftButtonProps extends ComponentProps<'button'> {
  look?: keyof typeof LOOKS;
}

export function SoftButton({ look = 'soft', className, ...rest }: SoftButtonProps) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex h-32 flex-none items-center justify-center gap-7 rounded-field px-14 text-detail leading-[inherit] font-medium disabled:cursor-default disabled:opacity-45',
        LOOKS[look],
        className,
      )}
      {...rest}
    />
  );
}
