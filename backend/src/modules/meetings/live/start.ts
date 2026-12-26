import * as Config from '../../../config/config.ts';
import { now } from '../../../lib/store.ts';
import { openRecording, recordedSecs } from '../audio.ts';
import { changed } from '../changes.ts';
import { SPEAKERS_PER_LINE } from '../lines.ts';
import { createMeeting, readSegments, saveMeetings, writeSegments } from '../repository.ts';
import type { LiveMeeting, Meeting, NewMeeting, SpokenSegment } from '../types.ts';
import { current, isCurrent, isNotchThere, setCurrent, tellSoon } from './current.ts';
import { noteGap } from './gaps.ts';

const SAVE_EVERY_MS = 4000;
const KEEP_ALIVE_MS = 4000;
const NO_ROOM = 'Check that this computer has free space.';

const highest = (numbers: number[]) => numbers.reduce((most, number) => Math.max(most, number), 0);

const buildLive = (meeting: Meeting, segments: SpokenSegment[]): LiveMeeting => ({
  meeting,
  segments,
  unfinished: {},
  paused: !!meeting.paused,
  mic: meeting.mic !== false,
  call: meeting.call !== false,
  hears: { mic: null, call: meeting.host === 'visit' ? true : null },
  host: meeting.host,
  channels: 1,
  recording: openRecording(meeting.id),
  line: null,
  recorder: null,
  waiting: [],
  fails: 0,
  lines: highest(segments.map(({ sp }) => Math.floor(sp / SPEAKERS_PER_LINE) + 1)),
  heardTo: highest(segments.map(({ end }) => end)),
  heardAt: now(),
  audioAt: now(),
});

function saveNow(live: LiveMeeting) {
  try {
    writeSegments(live.meeting.id, live.segments);
    saveMeetings();
  } catch {
    live.trouble = `Brok cannot save this meeting. ${NO_ROOM}`;
    tellSoon();
  }
}

function keepAlive({ line }: LiveMeeting) {
  if (line?.readyState === WebSocket.OPEN) line.send('{"type":"KeepAlive"}');
}

function run(meeting: Meeting, segments: SpokenSegment[]) {
  const live = buildLive(meeting, segments);
  setCurrent(live);
  noteGap(live, live.heardTo, meeting.secs);
  live.recording.on('error', () => {
    if (isCurrent(live)) live.trouble = `Brok cannot save the recording. ${NO_ROOM}`;
    tellSoon();
  });
  live.saving = setInterval(() => saveNow(live), SAVE_EVERY_MS);
  live.keepingAlive = setInterval(() => keepAlive(live), KEEP_ALIVE_MS);
  writeSegments(meeting.id, segments);
  changed();
  return meeting;
}

export function start(options: NewMeeting) {
  if (current()) throw new Error('A meeting is already being written down');
  if (!Config.get().deepgramKey)
    throw new Error('Add a Deepgram key in Settings, Accounts and keys, so Brok can listen');
  return run(createMeeting({ ...options, host: options.host ?? (isNotchThere() ? 'notch' : 'window') }), []);
}

export function resume(meeting: Meeting) {
  meeting.secs = recordedSecs(meeting.id);
  return run(meeting, readSegments(meeting.id));
}
