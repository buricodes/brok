import { yOf } from './chartScale.ts';
import { weekday } from './format.ts';
import { Tip } from './Tip.tsx';
import { usedAt, WEEK, type Curve, type StartedWeek } from './weekCurve.ts';
import { clockOf } from '@/lib/times.ts';

const TIP_ABOVE = 66;

interface WeekReadingProps {
  week: StartedWeek;
  curve: Curve;
  rate: number;
  at: number;
}

export function WeekReading({ week, curve, rate, at }: WeekReadingProps) {
  const isPast = at <= curve.gone;
  const used = isPast ? usedAt(curve, at) : Math.min(100, rate * at);
  const when = week.start + at * WEEK;
  const left = `${(at * 100).toFixed(2)}%`;
  return (
    <div>
      <i className="pointer-events-none absolute inset-y-0 w-1 bg-crosshair" style={{ left }} />
      <i
        className="pointer-events-none absolute -m-4 size-8 rounded-half bg-white"
        style={{ left, top: `${yOf(used).toFixed(1)}px` }}
      />
      <Tip left={at * 100} top={Math.max(-4, Math.round(yOf(used) - TIP_ABOVE))}>
        <b className="font-semibold">{`${Math.round(used)}%`}</b> {isPast ? 'used' : 'expected'}
        <br />
        <span className="text-dim">{`${weekday(when)}, ${clockOf(when)}`}</span>
      </Tip>
    </div>
  );
}
