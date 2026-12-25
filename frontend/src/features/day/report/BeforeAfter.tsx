import type { Compared, Summary } from '@shared/day.ts';
import { cn } from '@/lib/cn.ts';
import { Section } from '../parts/Section.tsx';
import { length, sinceDate } from '../words.ts';

type BeforeAfterProps = NonNullable<Summary['beforeAfter']>;

export function BeforeAfter({ title, since, days, rows }: BeforeAfterProps) {
  return (
    <Section
      title={`Since you started: ${title || 'your idea'}`}
      aside={
        <span className="inline-flex gap-14 text-day-note font-normal text-text-quiet">
          <Dot className="bg-tip-times">Week before</Dot>
          <Dot className="bg-pink-mid">{`Since ${sinceDate(since)}`}</Dot>
        </span>
      }
      note={`Average over ${days} days of trying.`}
    >
      <div className="mt-14 flex flex-col gap-16">
        {rows.map(row => (
          <Row key={row.label} {...row} />
        ))}
      </div>
    </Section>
  );
}

const Dot = ({ className, children }: { className: string; children: string }) => (
  <span className="inline-flex items-center gap-6">
    <i className={cn('size-10 rounded-half', className)} />
    {children}
  </span>
);

const POINT = 'absolute top-4 -ms-6 size-12 rounded-half shadow-point';

function Row({ label, sub, before, after, unit }: Compared) {
  const most = Math.max(before, after, 1) * 1.25;
  const placeOf = (value: number) => `${(value / most) * 100}%`;
  const inWords = (value: number) => (unit === 'min' ? length(value) : String(value));
  return (
    <div className="grid grid-cols-[190px_minmax(0,1fr)_150px] items-center gap-16">
      <div className="text-day-words">
        {label}
        <small className="block text-day-label text-text-quiet">{sub}</small>
      </div>
      <div
        className="relative h-20"
        role="img"
        aria-label={`${label}: before ${inWords(before)}, after ${inWords(after)}`}
      >
        <span className="absolute inset-x-0 top-9 h-2 rounded-hair bg-grid-line" />
        <span
          className="absolute top-9 h-2 bg-between"
          style={{ left: placeOf(Math.min(before, after)), width: placeOf(Math.abs(after - before)) }}
        />
        <span className={cn(POINT, 'bg-tip-times')} style={{ left: placeOf(before) }} />
        <span className={cn(POINT, 'bg-pink-mid')} style={{ left: placeOf(after) }} />
      </div>
      <div className="text-end text-day-small text-text-soft tabular-nums">
        {inWords(before)} to <b className="font-semibold text-text">{inWords(after)}</b>
      </div>
    </div>
  );
}
