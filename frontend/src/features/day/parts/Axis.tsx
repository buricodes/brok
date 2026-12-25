import { cn } from '@/lib/cn.ts';
import { hoursIn, shareOf, type Span } from '../runs.ts';
import { clock } from '../words.ts';

export function Axis({ span, every }: { span: Span; every: number }) {
  const ticks = hoursIn(span).filter((_, place) => place % every === 0);
  return (
    <div className="relative h-14 text-day-micro text-axis-ink tabular-nums" aria-hidden="true">
      {ticks.map(minute => (
        <span
          key={minute}
          className={cn(
            'absolute top-2 whitespace-nowrap',
            minute === span.to ? '-translate-x-full' : minute !== span.from && '-translate-x-1/2',
          )}
          style={{ left: `${shareOf(minute, span)}%` }}
        >
          {clock(minute)}
        </span>
      ))}
    </div>
  );
}
