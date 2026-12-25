import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn.ts';

const STAGGER_MS = 35;
const LAST_STAGGERED = 10;

interface AccessRowProps extends ComponentProps<'div'> {
  place: number;
  isNew: boolean;
}

export function AccessRow({ place, isNew, className, ...rest }: AccessRowProps) {
  return (
    <div
      style={isNew ? undefined : { animationDelay: `${Math.min(place, LAST_STAGGERED) * STAGGER_MS}ms` }}
      className={cn(
        'grid min-h-64 items-center gap-12 border-b border-rule-faint py-6',
        isNew ? 'animate-fly-in' : 'animate-row-in',
        className,
      )}
      {...rest}
    />
  );
}
