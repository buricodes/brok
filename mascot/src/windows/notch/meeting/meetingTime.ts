import type { NotchLiveMeeting } from '@shared/notch.ts';
import type { MeetingState } from './types.ts';

export const hearsNothing = ({ hears }: NotchLiveMeeting) => hears.mic === false && !hears.call;
const isNotListeningYet = ({ hears }: NotchLiveMeeting) => hears.mic == null && hears.call == null;

export function meetingClock({ now, seenAt }: MeetingState, time: number) {
  if (now?.mode !== 'live') return '';
  const stands = now.paused || hearsNothing(now) || isNotListeningYet(now);
  const seconds = now.secs + (stands ? 0 : Math.max(0, time - seenAt) / 1000);
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}
