import { useMemo, useState, type ReactNode } from 'react';
import type { Day } from '@shared/day.ts';
import { AT_THE_MAC } from '../categories.ts';
import { Axis } from '../parts/Axis.tsx';
import { RunTip } from '../parts/RunTip.tsx';
import { Footnotes, Section } from '../parts/Section.tsx';
import { Strip } from '../parts/Strip.tsx';
import { CategoryChip } from '../parts/Swatch.tsx';
import { lastMinuteOf, runsInFront, runsOnDisplay, type Run, type Span } from '../runs.ts';
import { FocusLane, MeetingsLane } from './Lanes.tsx';

interface TimelineProps {
  day: Day;
  span: Span;
}
const LONG_DAY = 900;
const tipFor = (run: Run) => <RunTip run={run} />;

export function Timeline({ day, span }: TimelineProps) {
  const [pointedAt, setPointedAt] = useState('');
  const isLit = pointedAt ? ({ cat }: Run) => cat === pointedAt : undefined;
  const lanes = useLanes(day, span);
  const strip = { span, isLit, tipFor };
  return (
    <Section
      title="Hour by hour"
      aside={
        <span className="flex flex-wrap gap-6">
          {AT_THE_MAC.filter(({ id }) => day.byCat[id]).map(category => (
            <CategoryChip key={category.id} of={category} onPoint={setPointedAt} />
          ))}
        </span>
      }
    >
      <div className="mt-14 grid grid-cols-[132px_minmax(0,1fr)] items-center gap-x-14 gap-y-8">
        <LaneName>Focus</LaneName>
        <FocusLane blocks={day.blocks} span={span} />
        <LaneName isMain note="What had focus">
          In front
        </LaneName>
        <Hours span={span}>
          <Strip {...strip} runs={lanes.front} height={22} now={day.now} wait={200} />
        </Hours>
        {day.meetings.length > 0 && (
          <>
            <LaneName>Meetings</LaneName>
            <MeetingsLane meetings={day.meetings} span={span} />
          </>
        )}
        {lanes.displays.length > 0 && (
          <>
            <div className="col-span-full mt-6 mb-2 h-1 bg-line" />
            <div className="col-span-full mt-2 text-day-tiny font-semibold tracking-lane text-text-faint uppercase">
              On screen, per display
            </div>
          </>
        )}
        {lanes.displays.map(({ id, name, note, runs }) => (
          <Lane key={id} name={name} note={note}>
            <Hours span={span}>
              <Strip {...strip} runs={runs} height={10} wait={350} />
            </Hours>
          </Lane>
        ))}
        <div />
        <Axis span={span} every={span.to - span.from > LONG_DAY ? 2 : 1} />
      </div>
      <Key />
    </Section>
  );
}

function useLanes(day: Day, { from, to }: Span) {
  return useMemo(() => {
    const span = { from, to };
    const upTo = lastMinuteOf(day, span);
    return {
      front: runsInFront(day.segments, span, upTo),
      displays: (day.lanes ?? []).map(({ id, name, builtIn, main, segments }) => ({
        id,
        name: name || id,
        note: builtIn ? 'Built in' : main ? 'Main display' : 'Display',
        runs: runsOnDisplay(segments, span, upTo),
      })),
    };
  }, [day, from, to]);
}

const Hours = ({ span, children }: { span: Span; children: ReactNode }) => (
  <div className="hour-lines relative" style={{ '--hours': (span.to - span.from) / 60 }}>
    {children}
  </div>
);

const Lane = ({ name, note, children }: { name: string; note: string; children: ReactNode }) => (
  <>
    <LaneName note={note}>{name}</LaneName>
    {children}
  </>
);

function LaneName({ isMain, note, children }: { isMain?: boolean; note?: string; children: string }) {
  return (
    <div
      className={
        isMain ? 'truncate text-day-note font-semibold text-text' : 'truncate text-day-note text-text-soft'
      }
    >
      {children}
      {note && <small className="block text-day-tiny text-text-faint">{note}</small>}
    </div>
  );
}

const KEYS = [
  { look: 'h-8 rounded-line bg-in-front', words: 'In front' },
  { look: 'h-8 rounded-line bg-in-front opacity-42', words: 'On screen, another app had focus' },
  { look: 'away-key h-8 rounded-line', words: 'Away from the Mac' },
  {
    look: 'h-7 rounded-t-mark border-2 border-b-0 border-pink-mid',
    words: 'Focus stretch, 25 minutes or more',
  },
];

function Key() {
  return (
    <Footnotes>
      {KEYS.map(({ look, words }) => (
        <span key={words} className="inline-flex items-center gap-6">
          <i className={`w-18 ${look}`} />
          {words}
        </span>
      ))}
      <span className="ms-auto inline-flex items-center gap-6">
        Only time in front counts towards categories.
      </span>
    </Footnotes>
  );
}
