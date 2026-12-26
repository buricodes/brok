import { now } from '../../../lib/store.ts';
import { bySpeaker } from '../../voice/deepgram.ts';
import type { Alternative } from '../../voice/types.ts';
import { SPEAKERS_PER_LINE } from '../lines.ts';
import type { LiveMeeting, PhoneLine, SpokenSegment } from '../types.ts';
import { tellSoon } from './current.ts';

interface Heard {
  type?: string;
  channel_index?: number[];
  channel?: { alternatives?: Alternative[] };
  start: number;
  duration: number;
  is_final?: boolean;
  from_finalize?: boolean;
}

function readHeard(data: string): Heard | null {
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
}

function speakersIn({ channel, start, duration }: Heard) {
  const best = channel?.alternatives?.[0];
  if (best?.words?.length) return bySpeaker(best.words);
  return best?.transcript ? [{ sp: 0, at: start, end: start + duration, text: best.transcript }] : [];
}

export function noteWritten(live: LiveMeeting, from: string, text: string) {
  const at = +live.meeting.secs.toFixed(2);
  live.segments.push({ ch: 0, sp: 0, at, end: at, text, from });
  live.heardAt = now();
  tellSoon();
}

export function takeWords(live: LiveMeeting, line: PhoneLine, data: string) {
  const heard = readHeard(data);
  if (heard?.type !== 'Results') return;
  const ch = line.channels > 1 ? (heard.channel_index?.[0] ?? 0) : 0;
  const found = speakersIn(heard).map(({ sp, at, end, text }): SpokenSegment => ({
    ch,
    sp: sp + line.number * SPEAKERS_PER_LINE,
    at: +(at + line.startsAt).toFixed(2),
    end: +(end + line.startsAt).toFixed(2),
    text,
  }));
  if (found.length) live.heardAt = now();
  if (heard.is_final) {
    live.heardTo = Math.max(live.heardTo, line.startsAt + heard.start + heard.duration);
    live.segments.push(...found);
  }
  live.unfinished[ch] = heard.is_final ? [] : found;
  if (heard.from_finalize) live.settled?.();
  tellSoon();
}
