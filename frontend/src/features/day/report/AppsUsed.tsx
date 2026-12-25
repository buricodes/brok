import { useState } from 'react';
import type { Day } from '@shared/day.ts';
import { categoryOf } from '../categories.ts';
import { PillButton } from '../parts/PillButton.tsx';
import { Section } from '../parts/Section.tsx';
import { tellDay, type ReportTools } from '../useReport.ts';
import { length } from '../words.ts';
import { AppIcon } from './AppIcon.tsx';
import { CategoryPicker } from './CategoryPicker.tsx';

const FIRST = 8;

interface AppsUsedProps extends Pick<ReportTools, 'load'> {
  day: Day;
  onPicking: (isPicking: boolean) => void;
}

export function AppsUsed({ day, onPicking, load }: AppsUsedProps) {
  const [showsAll, setShowsAll] = useState(false);
  const used = Object.entries(day.byApp).filter(([name]) => name !== 'Private');
  if (!used.length) return null;
  return (
    <Section
      isInRow
      title="Apps and sites"
      aside={
        <span className="text-day-note font-normal text-text-quiet">In front, plus time only on screen</span>
      }
    >
      <div className="mt-10 flex flex-col">
        {used.slice(0, showsAll ? undefined : FIRST).map(([name, minutes]) => (
          <AppRow key={name} name={name} minutes={minutes} day={day} onPicking={onPicking} load={load} />
        ))}
      </div>
      {used.length > FIRST && (
        <div className="mt-8 flex">
          <PillButton look="quiet" isFlush onClick={() => setShowsAll(!showsAll)}>
            {showsAll ? 'Show fewer' : `Show all ${used.length} apps and sites`}
          </PillButton>
        </div>
      )}
    </Section>
  );
}

interface AppRowProps extends AppsUsedProps {
  name: string;
  minutes: number;
}

function AppRow({ name, minutes, day, onPicking, load }: AppRowProps) {
  const { cat, catBy } = day.apps?.[name] ?? { cat: 'other' };
  const isYours = catBy === 'user';
  const onScreen = day.onScreen[name];

  async function sort(category: string, close: () => void) {
    await tellDay('category', { key: name, category });
    close();
    void load();
  }
  return (
    <div className="-mx-8 grid min-h-48 grid-cols-[30px_minmax(0,1fr)_auto_minmax(64px,auto)] items-center gap-12 rounded-row px-8 py-4 hover:bg-fill-faint">
      <AppIcon name={name} />
      <span className="min-w-0">
        <b className="block truncate text-day-words font-medium">{name}</b>
        <small className="block truncate text-day-label text-text-quiet">
          {isYours ? 'Sorted by you' : 'Sorted by Brok'}
        </small>
      </span>
      <CategoryPicker
        name={name}
        category={categoryOf(cat)}
        isYours={isYours}
        onPicking={onPicking}
        onPick={(category, close) => void sort(category, close)}
      />
      <span className="text-end text-day-words font-semibold tabular-nums">
        {length(minutes)}
        {!!onScreen && (
          <small className="block text-day-tiny font-normal whitespace-nowrap text-text-faint">
            +{length(onScreen)} on screen
          </small>
        )}
      </span>
    </div>
  );
}
