import type { ReactNode } from 'react';
import { cn } from '@/lib/cn.ts';
import { CATEGORIES } from '../categories.ts';
import { shareOf, type Run, type Span } from '../runs.ts';
import { useTip } from './Tips.tsx';

const GAP = 2;
const UNKNOWN = '#555';
const PATTERNS = { away: 'away-run', paused: 'paused-run' };

interface StripProps {
  runs: Run[];
  span: Span;
  height: number;
  width?: number;
  now?: number | null;
  wait?: number;
  isStill?: boolean;
  isLit?: (run: Run) => boolean;
  tipFor?: (run: Run) => ReactNode;
}

export function Strip(props: StripProps) {
  const { runs, span, height, now, wait = 180, isStill } = props;
  const nowAt = now != null && now < span.to ? shareOf(now, span) : undefined;
  return (
    <div className="relative overflow-hidden rounded-bar bg-track-dark" style={{ height }}>
      {nowAt !== undefined && (
        <span
          className={cn('future-run absolute inset-y-0', props.isLit && 'opacity-16')}
          style={{ left: `${nowAt}%`, width: `${100 - nowAt}%` }}
        />
      )}
      <div
        className={cn('absolute inset-0', !isStill && 'animate-wipe motion-reduce:animate-fade-in')}
        style={{ '--wait': `${wait}ms` }}
      >
        {runs.map(run => (
          <Piece key={run.start} run={run} {...props} />
        ))}
      </div>
      {nowAt !== undefined && (
        <span
          className="absolute -inset-y-2 w-2 rounded-hair bg-white shadow-now"
          style={{ left: `calc(${nowAt}% - 1px)` }}
        />
      )}
    </div>
  );
}

function Piece({ run, span, width = 760, isLit, tipFor }: StripProps & { run: Run }) {
  const tip = useTip();
  const minutes = run.end - run.start;
  const gap = (minutes * width) / (span.to - span.from) >= GAP * 3 ? GAP : 0;
  const share = Math.max(0, (minutes / (span.to - span.from)) * 100);
  const pattern = run.cat === 'away' ? 'away' : run.paused ? 'paused' : undefined;
  const color = CATEGORIES.find(({ id }) => id === run.cat)?.color ?? UNKNOWN;
  const isDim = isLit && !isLit(run);
  return (
    <i
      {...(tipFor && tip(tipFor(run)))}
      className={cn(
        'absolute inset-y-0 transition-opacity duration-200 ease-[ease]',
        run.paused ? '' : 'rounded-line',
        pattern && PATTERNS[pattern],
        isDim ? 'opacity-16' : run.onscreen && !pattern && 'opacity-42',
      )}
      style={{
        left: `calc(${shareOf(run.start, span)}% + ${gap / 2}px)`,
        width: `calc(${share}% - ${gap}px)`,
        background: pattern ? undefined : color,
      }}
    />
  );
}
