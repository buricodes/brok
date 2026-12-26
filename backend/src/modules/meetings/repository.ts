import fs from 'node:fs';
import path from 'node:path';
import * as Platform from '../../lib/platform.ts';
import { db, now, rid, save } from '../../lib/store.ts';
import type { Meeting, NewMeeting, NewMeetingSettings, SpokenSegment } from './types.ts';

const ROOM = 2;
const FOLDER = path.join(Platform.DATA, 'meetings');
const LONGEST_TITLE = 120;
const MOST_NEVER = 30;

const meetings = () => (db.meetings ??= {});
const fileOf = (id: string) => path.join(FOLDER, `${id}.json`);

export const saveMeetings = () => save();
export const listMeetings = () => Object.values(meetings()).sort((one, other) => other.at - one.at);
export const findMeeting = (id: string) => meetings()[id];
export function getMeeting(id: unknown): Meeting {
  const meeting = findMeeting(String(id));
  if (!meeting || !Object.hasOwn(meetings(), String(id)))
    throw new Error('That meeting is not here any more');
  return meeting;
}

export const findBot = (id: string) => db.agents[id];
export const leadBot = () => {
  const lead = db.agents[db.settings.mainAgentId ?? ''];
  return { id: lead?.id ?? '', name: lead?.name ?? 'Brok' };
};
export const ownerName = () => String(db.settings.firstName || '').trim();
export const listHelpers = () => Object.values(db.agents).filter(({ kind }) => kind !== ROOM);

export const settings = () => (db.meetingSettings ??= { auto: false, never: [], keepAudio: true });
export function setSettings({ auto, never, keepAudio }: NewMeetingSettings) {
  const current = settings();
  if (auto !== undefined) current.auto = !!auto;
  if (keepAudio !== undefined) current.keepAudio = !!keepAudio;
  if (Array.isArray(never)) current.never = never.map(String).slice(0, MOST_NEVER);
  save();
}

export function createMeeting({
  title = '',
  kind = 'meeting',
  app = '',
  host,
  link,
}: NewMeeting & { host: Meeting['host'] }) {
  const meeting: Meeting = {
    id: rid('meet_'),
    title: String(title).slice(0, LONGEST_TITLE),
    kind,
    app,
    host,
    at: now(),
    secs: 0,
    state: 'live',
    pad: '',
    marks: [],
    people: {},
    notes: null,
    ...(link && { link }),
  };
  meetings()[meeting.id] = meeting;
  save();
  return meeting;
}

export function deleteMeeting(id: string) {
  delete meetings()[id];
  fs.rmSync(fileOf(id), { force: true });
}

export function readSegments(id: string): SpokenSegment[] {
  try {
    return JSON.parse(fs.readFileSync(fileOf(id), 'utf8'));
  } catch {
    return [];
  }
}
export function writeSegments(id: string, segments: SpokenSegment[]) {
  fs.mkdirSync(FOLDER, { recursive: true, mode: 0o700 });
  const part = fileOf(id) + '.part';
  fs.writeFileSync(part, JSON.stringify(segments), { mode: 0o600 });
  fs.renameSync(part, fileOf(id));
}
export function savedAt(id: string) {
  try {
    return fs.statSync(fileOf(id)).mtimeMs;
  } catch {
    return 0;
  }
}
