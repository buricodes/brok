import type { WeekOfDays } from '@shared/day.ts';
import { SideBySide } from '../parts/Section.tsx';
import { FocusTile, Tile, Tiles } from '../parts/Tiles.tsx';
import { clock, dayName, length, longDate, today } from '../words.ts';
import { CategoryTable } from './CategoryTable.tsx';
import { EachDay } from './EachDay.tsx';
import { FocusHours } from './FocusHours.tsx';

const TRACKED_MINUTES = 60;

const sum = (numbers: number[]) => numbers.reduce((total, number) => total + number, 0);

export function WeekReport({ week, goal }: { week: WeekOfDays; goal: number }) {
  return (
    <>
      <WeekTiles week={week} goal={goal} />
      <EachDay days={week.days} />
      <SideBySide>
        <FocusHours days={week.focusByHour} />
        <CategoryTable days={week.days} before={week.byCatLastWeek ?? {}} />
      </SideBySide>
    </>
  );
}

function WeekTiles({ week: { days, best, longest }, goal }: { week: WeekOfDays; goal: number }) {
  const tracked = days.filter(({ active }) => active >= TRACKED_MINUTES);
  const count = tracked.length;
  const atGoal = tracked.filter(({ focus }) => focus >= (goal || 240)).length;
  const bestName = best && (best.date === today() ? 'Today' : longDate(best.date).split(' ')[0]);
  return (
    <Tiles>
      <FocusTile
        name="Focused this week"
        value={length(sum(days.map(({ focus }) => focus)))}
        note={`${atGoal} of ${count} days at goal`}
        percent={count ? (atGoal / count) * 100 : 0}
        label={`Focus goal met on ${atGoal} of ${count} days`}
      />
      <Tile
        name="On your Mac"
        value={length(sum(days.map(({ active }) => active)))}
        note={`${count} days tracked`}
      />
      <Tile
        name="Best day"
        value={bestName ?? 'None yet'}
        note={best ? `${length(best.focus)} focused` : ''}
      />
      <Tile
        name="Switches a day"
        value={count ? Math.round(sum(tracked.map(({ switches }) => switches)) / count) : 0}
        note="On tracked days"
      />
      <Tile
        name="Longest stretch"
        value={longest ? length(longest.end - longest.start) : 'None yet'}
        note={longest ? `${dayName(longest.date)}, ${clock(longest.start)}` : ''}
      />
    </Tiles>
  );
}
