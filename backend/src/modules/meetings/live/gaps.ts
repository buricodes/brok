import { BYTES_PER_SAMPLE, RATE } from '../audio.ts';
import type { LiveMeeting } from '../types.ts';

const SHORT_SECS = 1;

export const secsOfSound = ({ channels }: LiveMeeting, bytes: number) =>
  bytes / (RATE * BYTES_PER_SAMPLE * channels);
const waitingSecs = (live: LiveMeeting) =>
  secsOfSound(
    live,
    live.waiting.reduce((total, sound) => total + sound.length, 0),
  );
export const waitingFrom = (live: LiveMeeting) => live.meeting.secs - waitingSecs(live);

export function noteGap({ meeting }: Pick<LiveMeeting, 'meeting'>, from: number, to: number) {
  if (to - from < SHORT_SECS) return;
  const gaps = (meeting.gaps ??= []);
  const last = gaps.at(-1);
  if (last && from - last[1] < SHORT_SECS) last[1] = Math.max(last[1], to);
  else gaps.push([from, to]);
}
