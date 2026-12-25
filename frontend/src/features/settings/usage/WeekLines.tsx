import { useId } from 'react';
import { cn } from '@/lib/cn.ts';
import { HEIGHT, lineThrough, pointAt, WIDTH, yOf } from './chartScale.ts';
import type { Curve } from './weekCurve.ts';

const LEVELS = [
  { used: 100, stroke: 'stroke-axis-strong' },
  { used: 50, stroke: 'stroke-axis-faint' },
  { used: 0, stroke: 'stroke-axis-base' },
];

interface WeekLinesProps {
  curve: Curve;
  original: Curve | null;
  rate: number;
  runsOut: boolean;
}

export function WeekLines({ curve, original, rate, runsOut }: WeekLinesProps) {
  const fillId = useId();
  const line = lineThrough(curve);
  const end = Math.max(curve.gone, runsOut ? 100 / rate : 1);
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className="absolute inset-0 size-full overflow-visible *:[vector-effect:non-scaling-stroke]"
    >
      <defs>
        <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--color-pink-mid)" stopOpacity=".38" />
          <stop offset="1" stopColor="var(--color-pink-mid)" stopOpacity=".02" />
        </linearGradient>
      </defs>
      {LEVELS.map(({ used, stroke }) => (
        <path key={used} d={`M0 ${yOf(used).toFixed(1)}H${WIDTH}`} className={stroke} />
      ))}
      <path
        d={lineThrough(original ?? curve)}
        className={cn('fill-none stroke-curve-was', !original && 'opacity-0')}
        strokeWidth="1.5"
      />
      <path
        d={`${line}L${(curve.gone * WIDTH).toFixed(1)} ${HEIGHT}L0 ${HEIGHT}Z`}
        fill={`url(#${fillId})`}
      />
      <path
        d={line}
        className="fill-none stroke-pink-mid"
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d={`M${pointAt(curve.gone, curve.used)}L${pointAt(end, Math.min(100, rate))}`}
        className={cn('fill-none', runsOut ? 'stroke-amber' : 'stroke-pink-soft')}
        strokeWidth="2"
        strokeDasharray="1 6"
        strokeLinecap="round"
      />
    </svg>
  );
}
