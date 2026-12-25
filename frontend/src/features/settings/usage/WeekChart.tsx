import { useState, type PointerEvent } from 'react';
import { cn } from '@/lib/cn.ts';
import { yOf } from './chartScale.ts';
import { dayMarks, forecastOf, type Curve, type StartedWeek } from './weekCurve.ts';
import { WeekLines } from './WeekLines.tsx';
import { WeekReading } from './WeekReading.tsx';

interface WeekChartProps {
  week: StartedWeek;
  curve: Curve;
  original: Curve | null;
  isFirstTime: boolean;
}

export function WeekChart({ week, curve, original, isFirstTime }: WeekChartProps) {
  const [pointer, setPointer] = useState<number | null>(null);
  const { rate, runsOut } = forecastOf(week, curve);

  function follow(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    setPointer(Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)));
  }

  return (
    <>
      <div
        role="img"
        aria-label={`${Math.round(curve.used)} percent of the week's plan used with ${Math.round(curve.gone * 100)} percent of the week gone`}
        onPointerMove={follow}
        onPointerLeave={() => setPointer(null)}
        className="relative mt-26 h-232 touch-none"
      >
        <div className={cn('absolute inset-0', isFirstTime && 'animate-uncover')}>
          <WeekLines curve={curve} original={original} rate={rate} runsOut={runsOut} />
        </div>
        <span className="absolute top-5 left-0 text-tiny whitespace-nowrap text-dim">All of your plan</span>
        <span className="absolute top-109 left-0 text-tiny whitespace-nowrap text-dim">Half</span>
        <i
          className={cn(
            'absolute -m-6 size-12 rounded-half bg-white shadow-marker',
            isFirstTime && 'animate-pop',
          )}
          style={{ left: `${(curve.gone * 100).toFixed(2)}%`, top: `${yOf(curve.used).toFixed(1)}px` }}
        />
        {pointer !== null && <WeekReading week={week} curve={curve} rate={rate} at={pointer} />}
      </div>
      <div aria-hidden="true" className="relative mt-8 h-18 text-label leading-20 text-dim">
        {dayMarks(week).map(({ name, at }) => (
          <span key={at} className="absolute -translate-x-1/2" style={{ left: `${(at * 100).toFixed(2)}%` }}>
            {name}
          </span>
        ))}
      </div>
    </>
  );
}
