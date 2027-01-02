import type { Week } from '@shared/usage.ts';
import { clockOf } from '@/lib/times.ts';

interface WeekHeadlineProps {
  used: number;
  isThought?: boolean;
  forecast?: string;
  session?: Week['session'];
}

export function WeekHeadline({ used, isThought = false, forecast, session }: WeekHeadlineProps) {
  return (
    <div className="mt-14 flex flex-wrap items-end gap-22">
      <BigNumber value={used} />
      <p className="max-w-lead pb-1 text-lead tracking-lead text-pretty">
        <b className="font-semibold">{isThought ? 'is all you would have used.' : 'of this week is used.'}</b>
        {forecast && (
          <>
            {' '}
            <span className="text-dim">{forecast}</span>
          </>
        )}
      </p>
      {session && <SessionMeter {...session} />}
    </div>
  );
}

function BigNumber({ value }: { value: number }) {
  return (
    <span className="-ms-5 min-w-174 text-large font-semibold roomy:text-huge tracking-huge tabular-nums">
      {value}
      <small className="ms-5 text-unit font-medium tracking-unit text-dim">%</small>
    </span>
  );
}

function SessionMeter({ percent, resetAt }: { percent: number; resetAt: number }) {
  return (
    <div className="w-176 roomy:ms-auto pb-5 text-action leading-20 text-muted tabular-nums">
      <div className="mb-7 flex justify-between">
        <span>This session</span>
        <span className="text-text">{`${percent}%`}</span>
      </div>
      <div className="h-4 overflow-hidden rounded-bar bg-track">
        <i
          className="block h-full origin-left rounded-bar bg-text transition-transform duration-350 ease-glide"
          style={{ transform: `scaleX(${percent / 100})` }}
        />
      </div>
      {resetAt > 0 && <div className="mt-6 text-dim">{`Starts again at ${clockOf(resetAt)}`}</div>}
    </div>
  );
}
