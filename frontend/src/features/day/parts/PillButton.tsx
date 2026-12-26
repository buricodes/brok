import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn.ts';

const LOOKS = {
  plain: 'bg-fill text-text hover:bg-fill-strong',
  main: 'bg-text text-page hover:bg-brightest',
  quiet: 'bg-transparent text-text-soft hover:bg-fill-strong',
  outlined: 'bg-transparent text-text-soft shadow-outlined hover:bg-fill-strong',
  danger: 'bg-fill text-red hover:bg-fill-strong',
};

interface PillButtonProps extends Omit<ComponentProps<'button'>, 'type' | 'className'> {
  look?: keyof typeof LOOKS;
  isFlush?: boolean;
}

export function PillButton({ look = 'plain', isFlush, ...rest }: PillButtonProps) {
  return (
    <button
      type="button"
      className={cn(
        'pill-motion h-28 rounded-pill py-0 text-day-note font-medium whitespace-nowrap active:scale-97',
        isFlush ? 'px-0' : 'px-12',
        LOOKS[look],
      )}
      {...rest}
    />
  );
}
