import type { WeekDay } from '@shared/day.ts';
import { cn } from '@/lib/cn.ts';
import { AT_THE_MAC, minutesIn, type Category } from '../categories.ts';
import { Section } from '../parts/Section.tsx';
import { Swatch } from '../parts/Swatch.tsx';
import { length, signed } from '../words.ts';

const ABOUT_THE_SAME = 10;
const HEAD = 'px-0 py-6 text-day-label font-medium text-text-faint';
const CELL = 'border-t border-line px-0 py-7';

interface CategoryTableProps {
  days: WeekDay[];
  before: Record<string, number>;
}

function changeWords(change: number) {
  return Math.abs(change) < ABOUT_THE_SAME ? 'about the same' : signed(change);
}

export function CategoryTable({ days, before }: CategoryTableProps) {
  const canCompare = Object.keys(before).length > 0;
  return (
    <Section
      isInRow
      title="Categories, this week"
      note={canCompare ? 'Compared with the 7 days before.' : 'Comparisons start next week.'}
    >
      <table className="mt-10 w-full border-collapse text-day-small tabular-nums">
        <thead>
          <tr>
            <th className={cn(HEAD, 'text-start')}>Category</th>
            <th className={cn(HEAD, 'text-end')}>This week</th>
            <th className={cn(HEAD, 'text-end')}>Change</th>
            <th className={cn(HEAD, 'w-128 ps-24! text-start')}>Each day</th>
          </tr>
        </thead>
        <tbody>
          {AT_THE_MAC.map(category => {
            const daily = days.map(({ byCat }) => minutesIn(byCat, category.id));
            const total = daily.reduce((sum, minutes) => sum + minutes, 0);
            if (!total) return null;
            const change = canCompare ? changeWords(total - minutesIn(before, category.id)) : '';
            return <Row key={category.id} of={category} total={total} change={change} daily={daily} />;
          })}
        </tbody>
      </table>
    </Section>
  );
}

interface RowProps {
  of: Category;
  total: number;
  change: string;
  daily: number[];
}

function Row({ of, total, change, daily }: RowProps) {
  return (
    <tr>
      <td className={cn(CELL, 'flex items-center gap-8')}>
        <Swatch of={of} />
        {of.name}
      </td>
      <td className={cn(CELL, 'text-end')}>{length(total)}</td>
      <td className={cn(CELL, 'text-end text-text-quiet')}>{change}</td>
      <td className={cn(CELL, 'w-128 ps-24!')}>
        <Line daily={daily} color={of.color} />
      </td>
    </tr>
  );
}

function Line({ daily, color }: { daily: number[]; color: string }) {
  const most = Math.max(...daily, 1);
  const heightOf = (minutes: number) => 22 - (minutes / most) * 18;
  const points = daily.map((minutes, place) => `${(place / 6) * 100},${heightOf(minutes)}`).join(' ');
  return (
    <svg width="100" height="26" viewBox="-4 0 108 26" aria-hidden="true">
      <polyline
        points={points}
        fill="none"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
        className="stroke-tip-times"
      />
      <circle
        cx="100"
        cy={heightOf(daily.at(-1) ?? 0)}
        r="3.5"
        fill={color}
        strokeWidth="2"
        className="stroke-raised"
      />
    </svg>
  );
}
