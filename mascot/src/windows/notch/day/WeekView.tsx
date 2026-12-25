import type { CSSProperties } from 'react';
import type { WeekDay } from '@shared/day.ts';
import { BrokFace } from '../parts/BrokFace.tsx';
import { IconButton } from '../parts/Button.tsx';
import { BackIcon, OpenIcon } from '../parts/icons.tsx';
import { nth } from '../parts/order.ts';
import { useNotch } from '../state/useNotch.ts';
import { closeWeek, openReport } from './dayActions.ts';
import { DayChip } from './DayChip.tsx';
import { lengthOf } from './dayTimes.ts';
import * as Week from './weekSums.ts';

const HEIGHT = 100;

export function WeekView() {
  const { week } = useNotch();
  if (!week) return null;
  const { days } = week;
  const today = days.at(-1)?.date ?? '';
  const top = Week.weekTop(days);
  const best = Week.bestDay(week, today);
  const kinds = Week.WEEK_KINDS.filter(kind => Week.weekMinutes(days, kind) > 0);
  return (
    <>
      <WeekHead />
      <div className="body dk-nb">
        <div className="dk-cols2">
          <div className="in dk-colL" style={nth(2)}>
            <div className="dk-cols">
              {days.map((day, place) => (
                <DayColumn key={day.date} day={day} place={place} top={top} isToday={day.date === today} />
              ))}
            </div>
          </div>
          <div className="dk-colR">
            <div>
              <div className="in dk-title" style={nth(0)}>
                <span className="num">{lengthOf(Week.weekFocus(days))}</span>{' '}
                <span className="sf">focused</span>
              </div>
              <div className="in dk-sub" style={nth(1)}>
                In stretches of 25 minutes or more, over the last 7 days.
              </div>
            </div>
            <div className="in dk-chips" style={nth(3)}>
              {kinds.map(kind => (
                <DayChip
                  key={kind}
                  color={Week.weekColor(kind)}
                  name={Week.weekName(kind)}
                  minutes={Week.weekMinutes(days, kind)}
                />
              ))}
            </div>
            <div className="in dk-say" style={nth(4)}>
              <BrokFace size={18} />
              <span>
                {best ? (
                  <>
                    {best.name} was your best day, <b className="num">{best.focus}</b> focused.
                  </>
                ) : (
                  'Your first full week is still filling in.'
                )}
              </span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

const WeekHead = () => (
  <div className="ears pr-12 pl-16">
    <span className="ear gap-8">
      <IconButton title="Back" aria-label="Back" onPress={closeWeek}>
        <BackIcon />
      </IconButton>
      <BrokFace size={20} />
      Your week
    </span>
    <span className="ear gap-10 font-medium text-soft">
      Last 7 days
      <IconButton
        title="Open the full report"
        aria-label="Open the full report"
        onPress={() => openReport('week')}
      >
        <OpenIcon />
      </IconButton>
    </span>
  </div>
);

interface DayColumnProps {
  day: WeekDay;
  place: number;
  top: number;
  isToday: boolean;
}

function DayColumn({ day, place, top, isToday }: DayColumnProps) {
  const total = Week.totalOf(day);
  if (!total)
    return (
      <div className="dk-col">
        <div className="empty" style={{ height: HEIGHT }} />
        <span className="lbl">{Week.shortDay(day.date)}</span>
      </div>
    );
  const kinds = Week.WEEK_KINDS.filter(kind => Week.minutesOf(day, kind) > 0);
  return (
    <div className={isToday ? 'dk-col today' : 'dk-col'}>
      <span className="tot num">{Week.hoursOf(total)}</span>
      <div className="stack" style={{ '--i': place } as CSSProperties}>
        {kinds.map(kind => {
          const height = Math.max(1, (Week.minutesOf(day, kind) / top) * HEIGHT - 2);
          return <i key={kind} style={{ '--c': Week.weekColor(kind), height } as CSSProperties} />;
        })}
      </div>
      <span className="lbl">{isToday ? 'Today' : Week.shortDay(day.date)}</span>
    </div>
  );
}
