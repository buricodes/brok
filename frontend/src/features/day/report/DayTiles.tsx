import type { Day } from '@shared/day.ts';
import { FocusTile, Tile, Tiles } from '../parts/Tiles.tsx';
import { clock, length, shortDay, signed } from '../words.ts';

const USUAL_WITHIN = 3;

function besideUsual(value: number, usual: number, day: string) {
  const change = Math.round(value - usual);
  if (Math.abs(change) < USUAL_WITHIN) return `About your usual ${day}`;
  return `${signed(change)} on your usual ${day}`;
}

export function DayTiles({ day }: { day: Day }) {
  const { longest, usual, focus, focusGoal, active, first, switches, away } = day;
  const name = shortDay(day.date);
  const since = first != null ? `Since ${clock(first)}` : '';
  return (
    <Tiles>
      <FocusTile
        name="Focused"
        value={length(focus)}
        note={usual ? besideUsual(focus, usual.focus, name) : `Goal ${length(focusGoal)}`}
        percent={(focus / focusGoal) * 100}
        label={`${length(focus)} focused of a ${length(focusGoal)} goal`}
      />
      <Tile
        name="On your Mac"
        value={length(active)}
        note={usual ? besideUsual(active, usual.active, name) : since}
      />
      <Tile
        name="Longest stretch"
        value={longest ? length(longest.end - longest.start) : 'None yet'}
        note={longest ? `${clock(longest.start)} to ${clock(longest.end)}` : 'Needs 25 minutes'}
      />
      <Tile
        name="App switches"
        value={switches}
        note={usual ? `Usually ${usual.switches}` : 'Between different apps'}
      />
      <Tile name="Away" value={length(away)} note="Idle 2 minutes or more" />
    </Tiles>
  );
}
