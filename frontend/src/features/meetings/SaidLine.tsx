import type { PropsWithChildren, ReactNode } from 'react';
import { cn } from '@/lib/cn.ts';

interface SaidLineProps extends PropsWithChildren {
  heading: ReactNode;
  place?: number;
  isHeard?: boolean;
}

export function SaidLine({ heading, place, isHeard, children }: SaidLineProps) {
  return (
    <div data-line={place} className="mt-16">
      <b className="flex min-h-20 items-center gap-8 text-note leading-20 font-semibold text-muted">
        {heading}
      </b>
      <p
        className={cn(
          'heard-motion m-0 mt-1 rounded-small text-spoken text-pretty wrap-anywhere select-text',
          isHeard && 'bg-pink-faint shadow-heard',
        )}
      >
        {children}
      </p>
    </div>
  );
}
