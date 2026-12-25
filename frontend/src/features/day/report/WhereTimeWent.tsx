import type { Day } from '@shared/day.ts';
import { cn } from '@/lib/cn.ts';
import { CATEGORIES, minutesIn, type Category } from '../categories.ts';
import { Footnotes, Section } from '../parts/Section.tsx';
import { Swatch } from '../parts/Swatch.tsx';
import { length, shortDay, signed } from '../words.ts';

const USUAL_WITHIN = 5;

function comparisonWords({ usual, now, date }: Day) {
  if (!usual) return 'Comparisons start after two weeks.';
  if (now != null) return 'Comparisons show once the day is over.';
  return `Compared with your usual ${shortDay(date)} over the last ${usual.days} weeks.`;
}

function changeWords({ usual, now, byCat }: Day, id: string) {
  if (!usual || now != null) return '';
  const change = Math.round(minutesIn(byCat, id) - minutesIn(usual.byCat, id));
  return Math.abs(change) < USUAL_WITHIN ? 'usual' : signed(change);
}

export function WhereTimeWent({ day }: { day: Day }) {
  const { byCat } = day;
  const used = CATEGORIES.filter(({ id }) => byCat[id]).sort(
    (a, b) =>
      Number(a.id === 'away') - Number(b.id === 'away') || minutesIn(byCat, b.id) - minutesIn(byCat, a.id),
  );
  if (!used.length) return null;
  const most = Math.max(...used.map(({ id }) => minutesIn(byCat, id)));
  return (
    <Section
      isInRow
      title="Where the time went"
      note="Time in front, by category. Brok sorts apps and sites; you can change any of them."
    >
      <div className="mt-12 flex flex-col gap-2">
        {used.map(category => (
          <Row
            key={category.id}
            of={category}
            minutes={minutesIn(byCat, category.id)}
            most={most}
            change={changeWords(day, category.id)}
          />
        ))}
      </div>
      <Footnotes isClose>{comparisonWords(day)}</Footnotes>
    </Section>
  );
}

function Row({ of, minutes, most, change }: { of: Category; minutes: number; most: number; change: string }) {
  const isAway = of.id === 'away';
  return (
    <div className="-mx-8 grid h-34 grid-cols-[112px_minmax(0,1fr)_64px_52px] items-center gap-12 rounded-field px-8 hover:bg-fill-faint">
      <span className="flex items-center gap-8 text-day-words whitespace-nowrap">
        <Swatch of={of} />
        {of.name}
      </span>
      <span className="h-8 rounded-bar">
        <i
          className={cn('block h-full rounded-bar', isAway && 'away-bar')}
          style={{ width: `${(minutes / most) * 100}%`, background: isAway ? undefined : of.color }}
        />
      </span>
      <span className="text-end text-day-words font-semibold tabular-nums">{length(minutes)}</span>
      <span className="text-end text-day-label text-text-quiet tabular-nums">{change}</span>
    </div>
  );
}
