import type { Routine } from '@shared/routines.ts';
import { cn } from '@/lib/cn.ts';
import { stopsOf, type Stop } from './detailWords.ts';

const WIDTH = 88;
const STEP_MS = 90;

const LOOKS: Record<Stop['kind'], string> = {
  failed: 'text-bright before:bg-amber',
  next: 'text-brightest before:bg-pink',
  later: 'text-bright before:bg-share-4',
};

export function Road({ routine }: { routine: Routine }) {
  const { hold } = routine.look;
  if (!hold) return null;
  const stops = stopsOf(routine, hold);
  const failed = stops.filter(stop => stop.kind === 'failed').length;
  const step = WIDTH / Math.max(1, stops.length - 1);
  const placeOf = (place: number) => `${(place * step).toFixed(1)}%`;
  return (
    <div
      className={cn(
        'relative mt-20 mb-4 h-74 max-w-600 max-roomy:overflow-x-auto max-roomy:overflow-y-hidden',
        'before:absolute before:top-9 before:right-0 before:left-0 before:h-2 before:rounded-line before:bg-road',
        'max-roomy:[&>span:nth-of-type(n+4)]:[display:none]',
      )}
    >
      <i
        className="absolute top-9 left-0 h-2 origin-left animate-travel rounded-line bg-amber transition-[width] duration-600 ease-glide"
        style={{ width: placeOf(failed - 1) }}
      />
      {stops.map(({ time, note, kind }, place) => (
        <span
          key={place}
          style={{ left: placeOf(place), animationDelay: `${place * STEP_MS}ms` }}
          className={cn(
            'absolute top-4 animate-lift-stop text-note whitespace-nowrap tabular-nums transition-[left] duration-500 ease-glide',
            'before:mb-9 before:block before:size-12 before:rounded-half before:shadow-stop before:transition-colors before:duration-300 before:ease-[ease]',
            LOOKS[kind],
          )}
        >
          <b className="block font-strong">{time}</b>
          <span className="text-dim">{note}</span>
        </span>
      ))}
    </div>
  );
}
