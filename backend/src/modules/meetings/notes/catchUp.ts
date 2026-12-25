import { haiku } from '../../memory/index.ts';
import type { Line } from '../types.ts';
import { PLAIN, QUICK, fence, plain, scriptOf } from './words.ts';

const RECENT_SECS = 300;
const SYSTEM = `The user is in a meeting and lost the thread. Say in 2 or 3 short sentences what the last five minutes were about, and last of all whether anyone is waiting for the user. ${PLAIN} Reply with the sentences only.`;

export async function catchUp(lines: Line[], secs: number) {
  const recent = lines.filter(({ end }) => end > secs - RECENT_SECS);
  if (!recent.length) return 'Nothing has been said in the last five minutes.';
  return plain(await haiku(SYSTEM, fence(scriptOf(recent)), QUICK));
}
