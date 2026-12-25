import { categoryOf } from '../categories.ts';
import type { Run } from '../runs.ts';
import { clock, length } from '../words.ts';
import { Swatch } from './Swatch.tsx';
import { TipTimes, TipTitle, TipWords } from './Tips.tsx';

export function RunTip({ run }: { run: Run }) {
  const { start, end, app, title, sum, onscreen, display, paused, cat } = run;
  const category = categoryOf(cat);
  const times = `${clock(start)} to ${clock(end)}`;
  if (paused && cat !== 'away')
    return (
      <>
        <TipTitle>Paused</TipTitle>
        <TipTimes>{times}. Brok noted nothing.</TipTimes>
      </>
    );
  return (
    <>
      <TipTitle>
        <Swatch of={category} />
        {app || 'Away from the Mac'}
      </TipTitle>
      {(sum || title) && <TipWords>{sum || title}</TipWords>}
      <TipTimes>
        {times}, {length(end - start)}
        {onscreen && ', on screen, not in front'}
        {display && (
          <>
            <br />
            {category.name}, {display}
          </>
        )}
      </TipTimes>
    </>
  );
}
