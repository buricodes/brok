import type { RefObject } from 'react';
import type { LiveMeeting, SpokenLine } from '@shared/meetings.ts';
import { COLUMN, SECOND_COLUMN } from '../columns.tsx';
import { hearsNothing } from '../liveKeeper.ts';
import { SaidLine } from '../SaidLine.tsx';
import { SpokenWords } from '../SpokenWords.tsx';
import { clock } from '../words.ts';
import { LastFiveMinutes } from './LastFiveMinutes.tsx';
import type { CatchUp } from './useCatchUp.ts';

interface SaidSoFarProps {
  live: LiveMeeting;
  lines: SpokenLine[];
  catchUp: CatchUp;
  box: RefObject<HTMLElement | null>;
  onScroll: () => void;
}

const DEAF = 'Brok cannot hear anything. Allow the microphone in Settings, This Mac.';

export function SaidSoFar({ live, lines, catchUp, box, onScroll }: SaidSoFarProps) {
  const trouble = live.trouble || (hearsNothing(live) ? DEAF : '');
  const isMarked = (place: number) => {
    const from = lines[place]?.at ?? 0;
    const to = lines[place + 1]?.at ?? Infinity;
    return live.marks.some(mark => mark >= from && mark < to);
  };
  return (
    <section
      ref={box}
      onScroll={onScroll}
      aria-label="What is being said"
      className={`${COLUMN} ${SECOND_COLUMN} px-28 py-24`}
    >
      <LastFiveMinutes catchUp={catchUp} />
      {trouble && (
        <p role="status" className="m-0 mb-14 text-pretty text-warning">
          {trouble}
        </p>
      )}
      {lines.map((line, place) => (
        <SaidLine
          key={place}
          heading={
            <>
              {line.who}
              <span className="font-normal whitespace-nowrap text-dim tabular-nums">{clock(line.at)}</span>
              {isMarked(place) && <span className="animate-said text-pink-soft">Marked</span>}
            </>
          }
        >
          <SpokenWords text={line.text} />
        </SaidLine>
      ))}
      {!lines.length && (
        <p className="m-0 text-pretty text-dim">
          {live.paused
            ? 'Paused. Nothing is being written down.'
            : 'What people say appears here, a moment after they say it.'}
        </p>
      )}
    </section>
  );
}
