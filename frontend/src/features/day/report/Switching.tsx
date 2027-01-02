import type { Day } from '@shared/day.ts';
import { cn } from '@/lib/cn.ts';
import { Section } from '../parts/Section.tsx';
import { TipTimes, TipTitle, useTip } from '../parts/Tips.tsx';
import type { Span } from '../runs.ts';
import { twoDigits } from '@/lib/twoDigits.ts';

const BUSY_HOUR = 15;
const TALLEST = 92;
const LEAST_TOP = 20;

export function Switching({ day, span }: { day: Day; span: Span }) {
  return (
    <Section
      title="Switching"
      aside={
        <span className="text-day-small font-normal text-text-quiet">
          <b className="font-bold text-text tabular-nums">{day.switches}</b> switches
        </span>
      }
      note="Each time a different app came to the front. Short hops break a stretch even when the work is the same."
    >
      <div className="mt-12 grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] items-end gap-24">
        <Hours byHour={day.switchesByHour} span={span} />
        <Pairs pairs={day.pairs} />
      </div>
    </Section>
  );
}

function Hours({ byHour, span }: { byHour: number[]; span: Span }) {
  const tip = useTip();
  const first = Math.floor(span.from / 60);
  const hours = Array.from({ length: Math.ceil(span.to / 60) - first }, (_, place) => {
    const hour = (first + place) % 24;
    return { hour, count: byHour[hour] ?? 0 };
  });
  const most = Math.max(...hours.map(({ count }) => count), LEAST_TOP);
  return (
    <div className="grid h-120 auto-cols-[minmax(0,1fr)] grid-flow-col items-end">
      {hours.map(({ hour, count }, place) => (
        <div
          key={place}
          {...tip(
            <>
              <TipTitle>
                {twoDigits(hour)}:00 to {twoDigits((hour + 1) % 24)}:00
              </TipTitle>
              <TipTimes>{count} switches</TipTimes>
            </>,
          )}
          className="flex h-full flex-col items-center justify-end gap-4"
        >
          <span
            className={cn(
              'w-14 origin-bottom animate-column rounded-t-bar motion-reduce:animate-fade-in',
              count >= BUSY_HOUR ? 'bg-talking' : 'bg-tip-times',
            )}
            style={{ '--place': place, height: (count / most) * TALLEST }}
          />
          <span className="text-day-micro text-text-faint tabular-nums">{twoDigits(hour)}</span>
        </div>
      ))}
    </div>
  );
}

function Pairs({ pairs }: Pick<Day, 'pairs'>) {
  const most = pairs[0]?.n || 1;
  return (
    <div className="flex flex-col gap-10">
      <div className="text-day-label text-text-quiet">Most swapped</div>
      {!pairs.length && <div className="text-day-small text-text-quiet">Nothing yet</div>}
      {pairs.slice(0, 4).map(({ a, b, n }) => (
        <div
          key={`${a}|${b}`}
          className="grid grid-cols-[minmax(0,1fr)_40px] items-center gap-10 text-day-small"
        >
          <div>
            {a} and {b}
            <div className="mt-5 h-6 rounded-mark bg-chip">
              <i
                className="block h-full rounded-mark bg-tip-times"
                style={{ width: `${(n / most) * 100}%` }}
              />
            </div>
          </div>
          <b className="text-end font-semibold tabular-nums">{n}</b>
        </div>
      ))}
    </div>
  );
}
