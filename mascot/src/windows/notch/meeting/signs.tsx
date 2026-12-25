import { cn } from '@/lib/cn.ts';
import { useNotch } from '../state/useNotch.ts';
import { meetingClock } from './meetingTime.ts';

export const Wave = () => (
  <span className="mwv" aria-hidden="true">
    <i />
    <i />
    <i />
    <i />
  </span>
);

export function MeetingClock({ isPaused }: { isPaused: boolean }) {
  const { meeting, time } = useNotch();
  return (
    <span className="ear num">
      <span className={cn('mrec', isPaused && 'off')} />
      <span className="mck">{meetingClock(meeting, time)}</span>
    </span>
  );
}
