import type { ReactNode } from 'react';
import { cn } from '@/lib/cn.ts';

interface SectionProps {
  title: ReactNode;
  aside?: ReactNode;
  note?: string;
  isInRow?: boolean;
  children: ReactNode;
}

export function Section({ title, aside, note, isInRow, children }: SectionProps) {
  return (
    <div className={cn('min-w-0 py-28', !isInRow && 'border-t border-line')}>
      <h3 className="m-0 flex items-center gap-10 text-day-heading font-semibold tracking-lead">
        {title}
        {aside && (
          <>
            <span className="flex-1" />
            {aside}
          </>
        )}
      </h3>
      {note && <div className="mt-4 text-day-small text-text-quiet">{note}</div>}
      {children}
    </div>
  );
}

export function SideBySide({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-48 border-t border-line">{children}</div>
  );
}

export function Footnotes({ isClose, children }: { isClose?: boolean; children: ReactNode }) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-18 text-day-note text-text-quiet',
        isClose ? 'mt-10' : 'mt-14',
      )}
    >
      {children}
    </div>
  );
}
