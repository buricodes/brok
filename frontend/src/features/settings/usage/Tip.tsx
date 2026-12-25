import type { PropsWithChildren } from 'react';
import { cn } from '@/lib/cn.ts';

const FURTHEST_LEFT = 9;
const FURTHEST_RIGHT = 91;

interface TipProps extends PropsWithChildren {
  left: number;
  top?: number;
  className?: string;
}

export function Tip({ left, top, className, children }: TipProps) {
  return (
    <div
      className={cn(
        'pointer-events-none absolute z-4 -translate-x-1/2 rounded-field bg-tip px-11 py-8',
        'text-label leading-18 whitespace-nowrap tabular-nums shadow-tip',
        className,
      )}
      style={{ left: `${Math.max(FURTHEST_LEFT, Math.min(FURTHEST_RIGHT, left))}%`, top }}
    >
      {children}
    </div>
  );
}
