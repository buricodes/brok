import { useNotch } from '../state/useNotch.ts';
import { dayEar } from './dayEar.ts';
import { lengthOf } from './dayTimes.ts';
import { FocusRing } from './FocusRing.tsx';

export function DayEar() {
  const { day } = useNotch().news;
  const kind = dayEar(day)?.kind;
  if (!day || !kind) return null;
  if (kind === 'paused')
    return (
      <span className="ear gap-6 text-11 text-quiet">
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <rect x="1.5" y="1" width="2.4" height="8" rx="1" fill="currentColor" />
          <rect x="6.1" y="1" width="2.4" height="8" rx="1" fill="currentColor" />
        </svg>
        Paused
      </span>
    );
  if (kind === 'ready')
    return (
      <span className="ear gap-6 text-11 text-bright">
        <span className="dk-ping">
          <i />
          <i />
        </span>
        Your day
      </span>
    );
  const focus = lengthOf(day.focus);
  return (
    <span className="ear num gap-6 text-11 text-pale" aria-label={`${focus} focused today`}>
      <FocusRing
        size={14}
        stroke={2.6}
        share={(day.focus / day.goal) * 100}
        label={`${focus} focused of a ${lengthOf(day.goal)} goal`}
      />
      {focus}
    </span>
  );
}
