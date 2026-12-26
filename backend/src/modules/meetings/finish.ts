import { now } from '../../lib/store.ts';
import { recordedSecs } from './audio.ts';
import { startWatching } from './join/watch.ts';
import * as Live from './live/index.ts';
import { noteGap } from './live/gaps.ts';
import { listMeetings, readSegments, saveMeetings, savedAt } from './repository.ts';
import type { LiveMeeting, Meeting } from './types.ts';
import { writeUp } from './writeUp.ts';

const CALL_GONE_MS = 30_000;
const QUIET_MS = 60_000;
const STILL_ON_MS = 5 * 60_000;
const LOST_MS = 5 * 60_000;
const CHECK_LOST_MS = 30_000;

let finishing: Promise<Meeting> | null = null;
let ending: NodeJS.Timeout | null = null;

export const isEnding = () => !!ending;
export function keepGoing() {
  clearTimeout(ending!);
  ending = null;
}

async function stopAndWrite() {
  keepGoing();
  const meeting = await Live.stop();
  writeUp(meeting.id);
  return meeting;
}

export function finish() {
  finishing ??= stopAndWrite().finally(() => {
    finishing = null;
  });
  return finishing;
}

export function endWhenQuiet(live: LiveMeeting) {
  ending = setTimeout(() => {
    if (Live.current() !== live) return;
    if (live.paused || now() - live.heardAt < QUIET_MS) endWhenQuiet(live);
    else finish().catch(() => {});
  }, CALL_GONE_MS);
}

const heardTo = (id: string) => readSegments(id).reduce((last, { end }) => Math.max(last, end), 0);

function recoverOne(meeting: Meeting) {
  const { id, state } = meeting;
  if (state === 'live' && meeting.host !== 'visit' && !Live.current() && now() - savedAt(id) < STILL_ON_MS) {
    Live.resume(meeting);
    return;
  }
  if (state === 'live') {
    meeting.secs = Math.round(recordedSecs(id));
    noteGap({ meeting }, heardTo(id), meeting.secs);
  }
  meeting.state = 'writing';
  writeUp(id);
}

export function recover() {
  for (const meeting of listMeetings())
    if (meeting.state === 'live' || meeting.state === 'writing') recoverOne(meeting);
  saveMeetings();
  startWatching();
  setInterval(() => {
    if (Live.silentFor() > LOST_MS) finish().catch(() => {});
  }, CHECK_LOST_MS);
}
