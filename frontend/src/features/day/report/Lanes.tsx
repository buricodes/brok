import type { Day } from '@shared/day.ts';
import { RunTip } from '../parts/RunTip.tsx';
import { TipTimes, TipTitle, useTip } from '../parts/Tips.tsx';
import { shareOf, type Span } from '../runs.ts';
import { clock, length } from '../words.ts';

const placeOf = ({ start, end }: { start: number; end: number }, span: Span) => ({
  left: `${shareOf(start, span)}%`,
  width: `${((end - start) / (span.to - span.from)) * 100}%`,
});

export function FocusLane({ blocks, span }: { blocks: Day['blocks']; span: Span }) {
  const tip = useTip();
  return (
    <div className="relative h-22">
      {blocks.map(block => {
        const { start, end, main } = block;
        const words = (
          <>
            <TipTitle>Focus stretch</TipTitle>
            <TipTimes>
              {clock(start)} to {clock(end)}, {length(end - start)}
              <br />
              Mostly {main}
            </TipTimes>
          </>
        );
        return (
          <div key={start} className="contents">
            <i
              {...tip(words)}
              className="absolute bottom-0 h-9 rounded-t-bar border-2 border-b-0 border-pink-mid"
              style={placeOf(block, span)}
            />
            <span
              className="absolute bottom-11 -translate-x-1/2 text-day-tiny font-semibold whitespace-nowrap text-pink-soft tabular-nums"
              style={{ left: `${shareOf((start + end) / 2, span)}%` }}
            >
              {length(end - start)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function MeetingsLane({ meetings, span }: { meetings: Day['meetings']; span: Span }) {
  const tip = useTip();
  return (
    <div className="relative h-22">
      {meetings.map((meeting, place) => {
        const { start, end, title } = meeting;
        return (
          <div key={place} className="contents">
            <i
              {...tip(<RunTip run={{ start, end, app: title, cat: 'talk' }} />)}
              className="absolute inset-y-0 rounded-small bg-call px-7 shadow-meeting"
              style={placeOf(meeting, span)}
            />
            <span
              className="absolute top-3 text-day-mini whitespace-nowrap text-call-text"
              style={{ left: `calc(${shareOf(end, span)}% + 6px)` }}
            >
              {title}
            </span>
          </div>
        );
      })}
    </div>
  );
}
