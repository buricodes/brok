import type { ReactNode } from 'react';
import type { Day, DaySettings } from '@shared/day.ts';
import { cn } from '@/lib/cn.ts';
import { PillButton } from '../parts/PillButton.tsx';
import { tellDay, type ReportTools } from '../useReport.ts';
import { length } from '../words.ts';
import { CALENDAR_NOTE, GOAL_NOTE, NOTED } from './choiceWords.ts';

const GOALS = [120, 180, 240, 300, 360];
const MOST_SITES = 16;

function sitesToNudge({ byApp, apps, settings }: Day) {
  const seen = Object.keys(byApp).filter(name => ['watch', 'social'].includes(apps?.[name]?.cat ?? ''));
  return [...new Set([...settings.nudgeOnly, ...seen])].slice(0, MOST_SITES);
}

export function DayChoices({ day, tools }: { day: Day; tools: ReportTools }) {
  const { settings } = day;
  const { nudgesOff, nudgeAfter, switchNudgeOff, calendar, calendarError, videoTitles, goal } = settings;

  async function set(settings: Partial<DaySettings>, isShownInReport = true) {
    tools.showSettings(settings);
    await tellDay('settings', settings);
    if (isShownInReport) await tools.load();
  }
  return (
    <div>
      <Choice
        name="Gentle nudges"
        note={`A quiet line in the notch after ${length(nudgeAfter)} on one video or feed site. At most one an hour.`}
      >
        <Toggle name="Gentle nudges" isOn={!nudgesOff} onChange={isOn => void set({ nudgesOff: !isOn })} />
      </Choice>
      <Choice
        name="Switching nudge"
        note="A line in the notch after a lot of back and forth between apps, offering to pick one thing with you."
      >
        <Toggle
          name="Switching nudge"
          isOn={!switchNudgeOff}
          onChange={isOn => void set({ switchNudgeOff: !isOn }, false)}
        />
      </Choice>
      {!nudgesOff && <NudgeOnly day={day} tools={tools} />}
      <Choice name="Meetings from your calendar" note={calendarError || CALENDAR_NOTE}>
        <Toggle
          name="Meetings from your calendar"
          isOn={calendar}
          onChange={isOn => void set({ calendar: isOn })}
        />
      </Choice>
      <Choice
        name="Remember what you watched"
        note="Keeps the names of videos you watched for your report. They stay on this Mac."
      >
        <Toggle
          name="Remember what you watched"
          isOn={videoTitles}
          onChange={isOn => void set({ videoTitles: isOn })}
        />
      </Choice>
      <Choice name="Daily focus goal" note={GOAL_NOTE}>
        <span className="flex gap-4">
          {GOALS.map(minutes => (
            <PillButton
              key={minutes}
              look={goal === minutes ? 'main' : 'quiet'}
              onClick={() => void tools.change('settings', { goal: minutes })}
            >
              {length(minutes)}
            </PillButton>
          ))}
        </span>
      </Choice>
      <Choice name="What Brok notes" note={NOTED} />
    </div>
  );
}

function NudgeOnly({ day, tools }: { day: Day; tools: ReportTools }) {
  const chosen = day.settings.nudgeOnly;
  const sites = sitesToNudge(day);
  const toggle = (site: string) =>
    tools.change('settings', {
      nudgeOnly: chosen.includes(site) ? chosen.filter(name => name !== site) : [...chosen, site],
    });
  return (
    <Choice
      name="Nudge only for"
      note={
        chosen.length
          ? 'Only these sites get the long stretch nudge.'
          : 'Every video and feed site. Pick some to narrow it down.'
      }
      below={
        <span className="mt-8 flex flex-wrap gap-6">
          {sites.map(site => (
            <PillButton
              key={site}
              look={chosen.includes(site) ? 'main' : 'outlined'}
              aria-pressed={chosen.includes(site)}
              onClick={() => void toggle(site)}
            >
              {site}
            </PillButton>
          ))}
          {!sites.length && <Note>Sites you watch or scroll show up here.</Note>}
        </span>
      }
    />
  );
}

const Note = ({ children }: { children: string }) => (
  <small className="block text-day-choice text-text-quiet">{children}</small>
);

interface ChoiceProps {
  name: string;
  note: string;
  below?: ReactNode;
  children?: ReactNode;
}

function Choice({ name, note, below, children }: ChoiceProps) {
  return (
    <div className="flex items-center gap-12 border-t border-line py-9 first:border-t-0">
      <span className="min-w-0 flex-1">
        <b className="block text-day-words font-medium">{name}</b>
        <Note>{note}</Note>
        {below}
      </span>
      {children}
    </div>
  );
}

function Toggle({
  name,
  isOn,
  onChange,
}: {
  name: string;
  isOn: boolean;
  onChange: (isOn: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      aria-label={name}
      onClick={() => onChange(!isOn)}
      className={cn('relative h-20 w-34 flex-none rounded-pill p-0', isOn ? 'bg-ok' : 'bg-fill-strong')}
    >
      <span
        className={cn(
          'absolute top-2 left-2 size-16 rounded-half bg-white transition-[translate] duration-180 ease-out motion-reduce:transition-none',
          isOn && 'translate-x-14',
        )}
      />
    </button>
  );
}
