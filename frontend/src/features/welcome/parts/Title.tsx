import type { ReactNode } from 'react';
import { cn } from '@/lib/cn.ts';

const SIZES = {
  team: 'text-welcome-team',
  setup: 'text-welcome-setup',
  first: 'text-welcome-first',
  week: 'text-welcome-week',
  found: 'text-welcome-found',
};

interface TitleProps {
  size: keyof typeof SIZES;
  lines: ReactNode[];
}

export function Title({ size, lines }: TitleProps) {
  return (
    <h1 className={cn('font-semibold text-balance', SIZES[size])}>
      {lines.map((line, place) => (
        <span key={place} className="block welcome-overflow-title">
          <span data-in="rise" className="inline-block">
            {line}
          </span>
        </span>
      ))}
    </h1>
  );
}
