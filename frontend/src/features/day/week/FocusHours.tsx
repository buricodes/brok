import { Fragment } from 'react';
import type { WeekOfDays } from '@shared/day.ts';
import { Section } from '../parts/Section.tsx';
import { TipTimes, TipTitle, useTip } from '../parts/Tips.tsx';
import { dayName, shortDay } from '../words.ts';
import { twoDigits } from '@/lib/twoDigits.ts';

const FIRST_HOUR = 7;
const HOURS = Array.from({ length: 14 }, (_, place) => FIRST_HOUR + place);
const strengthOf = (minutes: number) => 0.12 + Math.min(1, minutes / 60) * 0.88;

export function FocusHours({ days }: { days: WeekOfDays['focusByHour'] }) {
  return (
    <Section isInRow title="When you focus best" note="Minutes of focus in each hour. Darker means more.">
      <div className="mt-14 grid grid-cols-[44px_repeat(14,minmax(0,1fr))] items-center gap-3 text-day-tiny text-text-quiet tabular-nums">
        <span />
        {HOURS.map((hour, place) => (
          <span key={hour} className="text-center">
            {place % 2 ? '' : twoDigits(hour)}
          </span>
        ))}
        {days.map(({ date, minutes }) => (
          <Fragment key={date}>
            <span>{dayName(date)}</span>
            {minutes.map((count, place) => (
              <Hour key={place} day={shortDay(date)} hour={FIRST_HOUR + place} minutes={count} />
            ))}
          </Fragment>
        ))}
      </div>
      <div className="mt-10 flex items-center gap-6 text-day-mini text-text-quiet">
        Less
        {[0.15, 0.4, 0.7, 1].map(opacity => (
          <i key={opacity} className="h-10 w-18 rounded-mark bg-pink-mid" style={{ opacity }} />
        ))}
        More
      </div>
    </Section>
  );
}

function Hour({ day, hour, minutes }: { day: string; hour: number; minutes: number }) {
  const tip = useTip();
  if (!minutes) return <i className="h-22 rounded-bar bg-no-focus" />;
  return (
    <i
      {...tip(
        <>
          <TipTitle>
            {day}, {twoDigits(hour)}:00
          </TipTitle>
          <TipTimes>{minutes} minutes of focus</TipTimes>
        </>,
      )}
      className="h-22 rounded-bar bg-pink-mid"
      style={{ opacity: strengthOf(minutes) }}
    />
  );
}
