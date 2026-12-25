import type { CSSProperties } from 'react';
import type { DayRun, NotchDay } from '@shared/notch.ts';
import { DAY_COLORS } from './categories.ts';
import { clockAt, shareOf, shownHours, type Shown } from './dayTimes.ts';

const LEAST_WITH_GAP = 6;
const GAP = 2;
const LONG_DAY = 720;
const LAST_ROOM = 30;

interface DayStripProps {
  day: NotchDay;
  height: number;
  width: number;
  showsNow?: boolean;
}

export function DayStrip({ day, height, width, showsNow }: DayStripProps) {
  const shown = shownHours(day);
  const { from, to } = shown;
  const now = showsNow && day.now && day.now < to ? shareOf(day.now, shown) : null;
  const runs = day.runs5.filter(({ start, end }) => end > from && start < to);
  return (
    <>
      <FocusBrackets blocks={day.blocks} shown={shown} />
      <div className="dk-strip" style={{ '--h': `${height}px` } as CSSProperties}>
        {now !== null && (
          <>
            <i className="future" style={{ left: `${now}%`, width: `${100 - now}%` }} />
            <span className="nowtick" style={{ left: `calc(${now}% - 1px)` }} />
          </>
        )}
        <div className="dk-draw">
          {runs.map(run => (
            <Run key={run.start} run={run} shown={shown} width={width} />
          ))}
        </div>
      </div>
      <div className="mt-5">
        <Hours shown={shown} />
      </div>
    </>
  );
}

function Run({ run, shown, width }: { run: DayRun; shown: Shown; width: number }) {
  const { from, to } = shown;
  const start = Math.max(run.start, from);
  const share = ((Math.min(run.end, to) - start) / (to - from)) * 100;
  const gap = (share / 100) * width >= LEAST_WITH_GAP ? GAP : 0;
  const color = run.paused ? 'transparent' : (DAY_COLORS[run.cat ?? ''] ?? '#555');
  const away = run.cat === 'away' ? 'away' : '';
  const style = {
    '--c': color,
    left: `calc(${shareOf(start, shown)}% + ${gap / 2}px)`,
    width: `calc(${share}% - ${gap}px)`,
  } as CSSProperties;
  return <i className={run.paused ? 'paused' : away} style={style} />;
}

function FocusBrackets({ blocks, shown }: { blocks: NotchDay['blocks']; shown: Shown }) {
  return (
    <div className="dk-brackets" aria-hidden="true">
      {blocks
        .filter(({ end }) => end > shown.from)
        .map(({ start, end }) => {
          const left = shareOf(Math.max(start, shown.from), shown);
          const width = shareOf(Math.min(end, shown.to), shown) - left;
          return <i key={start} style={{ left: `${left}%`, width: `${width}%` }} />;
        })}
    </div>
  );
}

function Hours({ shown: { from, to } }: { shown: Shown }) {
  const step = to - from > LONG_DAY ? 180 : 120;
  const first = Math.ceil(from / step) * step;
  const hours = Array.from({ length: Math.floor((to - first) / step) + 1 }, (_, i) => first + i * step);
  const sideOf = (hour: number) => {
    const isLast = hour === to || (hour === hours.at(-1) && to - hour < LAST_ROOM);
    return `${hour === from ? 'first' : ''}${isLast ? ' last' : ''}`;
  };
  return (
    <div className="dk-axis" aria-hidden="true">
      {hours.map(hour => (
        <span key={hour} className={sideOf(hour)} style={{ left: `${shareOf(hour, { from, to })}%` }}>
          {clockAt(hour)}
        </span>
      ))}
    </div>
  );
}
