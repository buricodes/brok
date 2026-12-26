import { useMemo, type PointerEvent } from 'react';
import type { WeatherHour } from '@shared/handyCards.ts';
import { acrossOf, GROUND, HEIGHT, heightsOf, hourAt, lineOf, rainOf, WIDTH } from './curve.ts';
import { skyAt } from './weatherWords.ts';

const MARKED = [0, 3, 6, 9, 12, 15, 18, 21];
const percent = (part: number, whole: number) => `${(part / whole) * 100}%`;

interface WeatherCurveProps {
  hours: WeatherHour[];
  hour: number;
  onHour: (hour: number) => void;
  onLeave: () => void;
}

export function WeatherCurve({ hours, hour, onHour, onLeave }: WeatherCurveProps) {
  const heights = useMemo(() => heightsOf(hours), [hours]);
  const height = heights[hour] ?? GROUND;
  const across = acrossOf(hour);
  const { temperature = 0, sky = 'sun' } = hours[hour] ?? {};
  const point = ({ currentTarget, clientX }: PointerEvent) => {
    const { left, width } = currentTarget.getBoundingClientRect();
    onHour(hourAt((clientX - left) / width));
  };
  return (
    <div
      onPointerMove={point}
      onPointerLeave={onLeave}
      className="relative aspect-weather w-full cursor-crosshair self-start rounded-small has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-pink-soft"
    >
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true" className="block size-full overflow-visible">
        {rainOf(hours).map(({ hour: wet, d }) => (
          <path key={wet} d={d} className="animate-lift-quick stroke-rain stroke-3 [stroke-linecap:round]" />
        ))}
        <path d={`M${across} ${height}V${GROUND}`} className="stroke-crosshair" />
        <path d={lineOf(heights)} pathLength="1" className="weather-line" />
        {MARKED.map(marked => (
          <text
            key={marked}
            x={acrossOf(marked)}
            y={HEIGHT - 3}
            textAnchor="middle"
            className="fill-dim text-tick"
          >
            {`${marked}:00`}
          </text>
        ))}
      </svg>
      <span
        aria-hidden="true"
        className="weather-dot-motion pointer-events-none absolute size-11 -translate-1/2 rounded-half bg-pink-mid shadow-weather-dot"
        style={{ left: percent(across, WIDTH), top: percent(height, HEIGHT) }}
      />
      <input
        type="range"
        min={0}
        max={hours.length - 1}
        value={hour}
        aria-label="Hour of the day"
        aria-valuetext={`${hour}:00, ${Math.round(temperature)} degrees, ${skyAt(sky, hour)}`}
        onChange={({ target }) => onHour(Number(target.value))}
        className="pointer-events-none absolute inset-0 m-0 size-full opacity-0"
      />
    </div>
  );
}
