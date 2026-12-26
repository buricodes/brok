import type { WeatherDay } from '@shared/handyCards.ts';
import { cn } from '@/lib/cn.ts';
import { SkyIcon } from './SkyIcon.tsx';
import { dayName, daySpoken } from './weatherWords.ts';

interface WeatherDaysProps {
  days: WeatherDay[];
  chosen: number;
  today: string;
  onChoose: (day: number) => void;
}

export function WeatherDays({ days, chosen, today, onChoose }: WeatherDaysProps) {
  const highest = Math.max(...days.map(({ high }) => high));
  const lowest = Math.min(...days.map(({ low }) => low));
  const share = (degrees: number) => `${(degrees / Math.max(1, highest - lowest)) * 100}%`;
  return (
    <div role="group" aria-label="The next days" className="mt-8 flex">
      {days.map((day, place) => {
        const isChosen = place === chosen;
        return (
          <button
            key={day.date}
            type="button"
            aria-pressed={isChosen}
            aria-label={daySpoken(day, today)}
            onClick={() => onChoose(place)}
            className={cn(
              'tone-motion flex min-w-0 flex-1 flex-col items-center gap-4 rounded-row pt-8 pb-7 text-label',
              isChosen ? 'bg-raised text-brightest' : 'text-muted hover:text-brightest',
            )}
          >
            <span>{dayName(day, today)}</span>
            <SkyIcon sky={day.sky} />
            <span className="tabular-nums">{day.high}°</span>
            <span className="relative h-30 w-3 rounded-pill bg-track-soft">
              <span
                style={{ top: share(highest - day.high), bottom: share(day.low - lowest) }}
                className={cn(
                  'absolute inset-x-0 min-h-3 rounded-pill',
                  isChosen ? 'bg-pink-mid' : 'bg-weather-span',
                )}
              />
            </span>
            <span className="text-dim tabular-nums">{day.low}°</span>
          </button>
        );
      })}
    </div>
  );
}
