import type { ReactNode } from 'react';
import { ButtonShape } from '@/components/waiting/shapes.tsx';
import { cn } from '@/lib/cn.ts';
import type { Report, ReportTools, View } from './useReport.ts';
import { daysLater, longDate, shortDate, timeOf, today } from './words.ts';

export interface HeadProps {
  report?: Report;
  view: View;
  tools: ReportTools;
}

export function PageHead({ report, view, tools }: HeadProps) {
  const { week, day } = report ?? {};
  return (
    <div className="flex min-h-44 items-center gap-12">
      <h2 className="m-0 text-day-title font-mark tracking-unit">Your day</h2>
      {view === 'week' ? (
        <span className="ms-6 inline-flex items-center">
          <DateName>{week ? `${shortDate(week.from)} to ${shortDate(week.to)}` : 'This week'}</DateName>
        </span>
      ) : (
        <DayChoice date={day?.date ?? today()} firstDay={day?.firstDay} load={tools.load} />
      )}
      <span className="flex-1" />
      <span className="inline-flex rounded-field bg-quiet-fill p-2" role="group" aria-label="Show">
        {(['day', 'week'] as const).map(name => (
          <ViewButton
            key={name}
            name={name}
            isOn={view === name}
            onPick={() => void tools.load({ view: name })}
          />
        ))}
      </span>
      {report ? <TrackingPill report={report} tools={tools} /> : <ButtonShape isPill width={112} />}
    </div>
  );
}

const DateName = ({ children }: { children: ReactNode }) => (
  <span className="px-4 text-day-text font-medium text-text-soft">{children}</span>
);

interface DayChoiceProps extends Pick<ReportTools, 'load'> {
  date: string;
  firstDay?: string | null;
}

function DayChoice({ date, firstDay, load }: DayChoiceProps) {
  const now = today();
  const isToday = date === now;
  const go = (count: number) => {
    const day = daysLater(date, count);
    void load({ day: day > now ? now : day });
  };
  return (
    <span className="ms-6 inline-flex items-center gap-2">
      <Arrow
        label="Previous day"
        line="M8.5 3 4.5 7l4 4"
        isDisabled={!!firstDay && date <= firstDay}
        onClick={() => go(-1)}
      />
      <DateName>{isToday ? `Today, ${longDate(date)}` : longDate(date)}</DateName>
      <Arrow label="Next day" line="M5.5 3l4 4-4 4" isDisabled={isToday} onClick={() => go(1)} />
    </span>
  );
}

interface ArrowProps {
  label: string;
  line: string;
  isDisabled: boolean;
  onClick: () => void;
}

function Arrow({ label, line, isDisabled, onClick }: ArrowProps) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={isDisabled}
      onClick={onClick}
      className="grid size-28 place-items-center rounded-half px-6 py-1 text-text-soft enabled:hover:bg-fill enabled:hover:text-text disabled:cursor-default disabled:opacity-30"
    >
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <path
          d={line}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

function ViewButton({ name, isOn, onPick }: { name: View; isOn: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={isOn}
      onClick={onPick}
      className={cn(
        'rounded-segment px-11 py-4 text-day-note font-medium hover:text-text',
        isOn ? 'bg-connector text-text' : 'text-text-soft',
      )}
    >
      {name === 'day' ? 'Day' : 'Week'}
    </button>
  );
}

function TrackingPill({ report: { day }, tools }: { report: Report; tools: ReportTools }) {
  const { paused } = day.settings;
  const pausedWords = paused?.until ? `Paused until ${timeOf(paused.until)}` : 'Paused';
  return (
    <button
      type="button"
      title={paused ? 'Resume tracking' : 'Pause for an hour'}
      onClick={() => void tools.change('pause', { paused: paused ? null : 'hour' })}
      className="inline-flex h-32 items-center gap-8 rounded-pill bg-raised py-0 ps-10 pe-12 text-day-small font-medium text-text hover:bg-raised-hover"
    >
      <i className={cn('size-7 rounded-half', paused ? 'bg-paused' : 'bg-ok')} />
      {paused ? pausedWords : 'Tracking on'}
    </button>
  );
}
