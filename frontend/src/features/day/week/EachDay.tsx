import type { WeekDay } from '@shared/day.ts';
import { cn } from '@/lib/cn.ts';
import { AT_THE_MAC, minutesIn } from '../categories.ts';
import { Section } from '../parts/Section.tsx';
import { CategoryName } from '../parts/Swatch.tsx';
import { TipTimes, TipTitle, useTip } from '../parts/Tips.tsx';
import { dayName, length, longDate } from '../words.ts';

const TALLEST = 168;
const LEAST_TOP = 720;
const FOOT = 22;
const MARKS = [0, 4, 8, 12];

const totalOf = ({ byCat }: WeekDay) => AT_THE_MAC.reduce((sum, { id }) => sum + minutesIn(byCat, id), 0);

export function EachDay({ days }: { days: WeekDay[] }) {
  const most = Math.max(LEAST_TOP, ...days.map(totalOf));
  const marks = MARKS.map(hour => ({ hour, bottom: FOOT + ((hour * 60) / most) * TALLEST }));
  return (
    <Section
      title="Each day"
      aside={
        <span className="flex flex-wrap gap-6">
          {AT_THE_MAC.map(category => (
            <CategoryName key={category.id} of={category} />
          ))}
        </span>
      }
      note="Time in front, by category."
    >
      <div className="relative mt-16 grid h-210 grid-cols-[40px_repeat(7,minmax(0,1fr))]">
        {marks.map(({ hour, bottom }) => (
          <span
            key={hour}
            className={cn('absolute right-0 left-40 h-1', hour ? 'bg-grid-line' : 'bg-dashes-strong')}
            style={{ bottom }}
          />
        ))}
        <div className="relative">
          {marks.map(({ hour, bottom }) => (
            <span
              key={hour}
              className="absolute right-8 translate-y-1/2 text-day-tiny text-text-faint tabular-nums"
              style={{ bottom }}
            >
              {hour}h
            </span>
          ))}
        </div>
        {days.map((day, place) => (
          <Column key={day.date} day={day} place={place} most={most} />
        ))}
      </div>
    </Section>
  );
}

function DayTip({ day: { date, byCat, focus } }: { day: WeekDay }) {
  const used = AT_THE_MAC.filter(({ id }) => byCat[id]);
  return (
    <>
      <TipTitle>{longDate(date)}</TipTitle>
      <TipTimes>
        {used.map(({ id, name }) => (
          <div key={id}>
            {name} {length(minutesIn(byCat, id))}
          </div>
        ))}
        {!used.length && <div>Nothing tracked</div>}
        <div>Focused {length(focus)}</div>
      </TipTimes>
    </>
  );
}

function Column({ day, place, most }: { day: WeekDay; place: number; most: number }) {
  const tip = useTip();
  const { byCat, date } = day;
  const total = totalOf(day);
  const name = dayName(date);
  return (
    <div {...tip(<DayTip day={day} />)} className="relative flex flex-col items-center justify-end pb-22">
      <span className="mb-4 text-day-mini font-semibold text-text-soft tabular-nums">
        {total ? length(total) : ''}
      </span>
      <div
        className="flex w-24 origin-bottom animate-column flex-col-reverse gap-2 motion-reduce:animate-fade-in"
        style={{ '--place': place }}
      >
        {AT_THE_MAC.filter(({ id }) => minutesIn(byCat, id) > 0).map(({ id, color }) => (
          <i
            key={id}
            className="block last:rounded-t-bar"
            style={{ background: color, height: Math.max(1, (minutesIn(byCat, id) / most) * TALLEST - 2) }}
          />
        ))}
      </div>
      <span
        className={cn(
          'absolute bottom-0 text-day-label',
          name === 'Today' ? 'font-semibold text-text' : 'text-text-quiet',
        )}
      >
        {name}
      </span>
    </div>
  );
}
