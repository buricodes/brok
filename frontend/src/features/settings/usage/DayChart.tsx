import { useState } from 'react';
import type { DayOfWork } from '@shared/usage.ts';
import { dayAndMonth, dollars } from './format.ts';
import { Tip } from './Tip.tsx';
import { scaleOf, totalOf } from './workSummary.ts';

interface DayChartProps {
  days: DayOfWork[];
  bot: { id: string; name: string };
}

export function DayChart({ days, bot }: DayChartProps) {
  const [shown, setShown] = useState<number | null>(null);
  const { top, lines } = scaleOf(days);
  const heightOf = (amount: number) => `${((amount / top) * 100).toFixed(2)}%`;
  const shownDay = shown === null ? undefined : days[shown];
  return (
    <>
      <div
        onPointerLeave={() => setShown(null)}
        className="relative mt-32 flex h-130 items-end border-b border-axis-base"
      >
        {lines.map(line => (
          <div key={line} className="absolute inset-x-0 h-1 bg-button" style={{ bottom: heightOf(line) }}>
            <span className="absolute -top-17 end-0 text-tick text-axis tabular-nums">{`$${line}`}</span>
          </div>
        ))}
        {days.map((day, index) => {
          const total = totalOf(day);
          const own = day.bots[bot.id] ?? 0;
          return (
            <button
              key={day.day}
              type="button"
              aria-label={`${dayAndMonth(day.day)}, ${dollars(total)}, ${bot.name} ${dollars(own)}`}
              onPointerEnter={() => setShown(index)}
              onFocus={() => setShown(index)}
              className="group/day relative flex h-full min-w-0 flex-1 cursor-default flex-col items-center justify-end gap-2"
            >
              <i
                className="bar-motion block w-[min(20px,calc(100%-2px))] rounded-t-bar bg-bar-others group-hover/day:brightness-118 group-focus-visible/day:brightness-118"
                style={{ height: heightOf(total - own) }}
              />
              <i
                className="bar-motion block w-[min(20px,calc(100%-2px))] bg-pink-mid group-hover/day:brightness-118 group-focus-visible/day:brightness-118"
                style={{ height: heightOf(own) }}
              />
            </button>
          );
        })}
        {shownDay && shown !== null && (
          <DayTip day={shownDay} bot={bot} left={Math.round(((shown + 0.5) / days.length) * 1000) / 10} />
        )}
      </div>
      <div className="mt-6 flex justify-between text-label leading-20 text-dim tabular-nums">
        <span>{days[0] && dayAndMonth(days[0].day)}</span>
        <span>Today</span>
      </div>
    </>
  );
}

function DayTip({ day, bot, left }: { day: DayOfWork; bot: DayChartProps['bot']; left: number }) {
  const total = totalOf(day);
  const own = day.bots[bot.id] ?? 0;
  return (
    <Tip left={left} className="bottom-[calc(100%-40px)] transition-[left] duration-120 ease-out">
      <b className="font-semibold">{`${dayAndMonth(day.day)}, ${dollars(total)}`}</b>
      <br />
      <span className="text-dim">{bot.name}</span> {dollars(own)}
      <br />
      <span className="text-dim">Everyone else</span> {dollars(total - own)}
    </Tip>
  );
}
