import type { Day } from '@shared/day.ts';
import { Axis } from '../parts/Axis.tsx';
import { BrokFace } from '../parts/BrokFace.tsx';
import { Strip } from '../parts/Strip.tsx';
import { lastMinuteOf, runsInFront, spanOf } from '../runs.ts';
import { length } from '../words.ts';
import type { DayReportProps } from './DayReport.tsx';
import { Privacy } from './Privacy.tsx';

const FACTS = [
  {
    title: 'What Brok looks at',
    lines: [
      'The app in front and its window title',
      'The site name in your browser',
      'Which app is visible on each display',
      'When you step away',
    ],
  },
  {
    title: 'What it never looks at',
    lines: [
      'Screenshots or the content of your screen',
      'Keystrokes or anything you type',
      'Private windows and apps you exclude',
      'Full web addresses',
    ],
  },
  {
    title: 'How Brok talks about it',
    lines: [
      'One glance in the notch, any time',
      'A short summary in the evening',
      'A gentle nudge after a long video stretch',
      'Ideas, never scores or streaks',
    ],
  },
];

export function FirstDays({ report: { day }, tools, forget }: DayReportProps) {
  return (
    <>
      <div className="border-t border-line py-28">
        <div className="flex flex-col items-center pt-36 pb-12 text-center">
          <BrokFace size={56} />
          <h3 className="m-0 mt-18 mb-6 text-day-welcome font-mark tracking-unit">
            Brok is getting to know your day
          </h3>
          <p className="m-0 max-w-note text-day-welcome-body text-pretty text-text-soft">
            Brok notes which app is in front a few times a minute, on this Mac only. Your first summary
            arrives this evening, and the ideas get better after a week.
          </p>
          {day.segments.length > 0 && <SoFar day={day} />}
        </div>
      </div>
      <div className="grid grid-cols-[repeat(3,minmax(0,1fr))] gap-16">
        {FACTS.map(({ title, lines }) => (
          <div key={title} className="min-w-0 border-t border-line py-28">
            <h4 className="m-0 mb-8 text-day-text font-semibold">{title}</h4>
            <ul className="m-0 ps-16 text-day-facts text-text-soft">
              {lines.map(line => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <Privacy day={day} tools={tools} forget={forget} />
    </>
  );
}

function SoFar({ day }: { day: Day }) {
  const span = spanOf(day);
  return (
    <div className="mt-26 w-full max-w-760 text-start">
      <div className="mb-8 flex justify-between text-day-note text-text-quiet">
        <span>So far</span>
        <span className="tabular-nums">{length(day.active)}</span>
      </div>
      <Strip
        runs={runsInFront(day.segments, span, lastMinuteOf(day, span))}
        span={span}
        height={18}
        now={day.now}
      />
      <div className="mt-6">
        <Axis span={span} every={4} />
      </div>
    </div>
  );
}
