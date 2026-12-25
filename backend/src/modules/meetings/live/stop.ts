import { now } from '../../../lib/store.ts';
import { changed } from '../changes.ts';
import { saveMeetings, writeSegments } from '../repository.ts';
import type { LiveMeeting } from '../types.ts';
import { getCurrent, setCurrent } from './current.ts';
import { noteGap, waitingFrom } from './gaps.ts';

const LAST_WORDS_MS = 2500;
const ENDED = 4000;

async function waitForLastWords(live: LiveMeeting) {
  const { line } = live;
  if (line?.readyState !== WebSocket.OPEN) return;
  await new Promise<void>(resolve => {
    live.settled = resolve;
    line.send('{"type":"Finalize"}');
    setTimeout(resolve, LAST_WORDS_MS);
  });
}

function hangUp(live: LiveMeeting) {
  const { line } = live;
  live.line = null;
  try {
    line?.send('{"type":"CloseStream"}');
    line?.close();
  } catch {}
}

async function closeRecording({ recording }: LiveMeeting) {
  if (recording.destroyed) return;
  await new Promise<unknown>(resolve => {
    recording.once('error', resolve);
    recording.end(resolve);
  });
}

export async function stop() {
  const live = getCurrent();
  const { meeting } = live;
  live.stopping = true;
  await waitForLastWords(live);
  if (live.waiting.length) noteGap(live, waitingFrom(live), meeting.secs);
  clearInterval(live.saving);
  clearInterval(live.keepingAlive);
  live.recorder?.close(ENDED);
  hangUp(live);
  live.segments.push(...Object.values(live.unfinished).flat());
  writeSegments(meeting.id, live.segments);
  await closeRecording(live);
  Object.assign(meeting, { secs: Math.round(meeting.secs), state: 'writing', endedAt: now() });
  setCurrent(null);
  saveMeetings();
  changed();
  return meeting;
}
