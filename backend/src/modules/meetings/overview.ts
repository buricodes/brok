import * as Config from '../../config/config.ts';
import * as Platform from '../../lib/platform.ts';
import * as DayLog from '../day/index.ts';
import { audioFile } from './audio.ts';
import { describeVisit, today } from './join/index.ts';
import { linesOf } from './lines.ts';
import * as Live from './live/index.ts';
import { briefFor, padLines } from './notes/index.ts';
import { listMeetings, readSegments, settings } from './repository.ts';
import type { Meeting } from './types.ts';

const MOST_SEARCHED = 40;
const MOST_PROMISES = 12;

export const allSettings = () => ({
  ...settings(),
  calendar: !!DayLog.settings().calendar,
  canHear: !!Config.get().deepgramKey,
  canWrite: Config.apiReady(),
  mac: Platform.MAC,
});

export const inShort = ({ id, title, at, secs, state, notes, error }: Meeting) => ({
  id,
  title: title || 'Meeting',
  at,
  secs,
  state,
  line: notes?.line || error || '',
});

export const inFull = (meeting: Meeting) => ({
  ...inShort(meeting),
  kind: meeting.kind,
  people: meeting.people,
  marks: meeting.marks,
  pad: meeting.pad,
  mine: padLines(meeting),
  notes: meeting.notes,
  fault: meeting.error || '',
  mail: meeting.mail || null,
  audio: !!audioFile(meeting.id),
  missing: meeting.state !== 'writing' && !!meeting.gaps?.length,
  lines: linesOf(readSegments(meeting.id), meeting),
});

const openPromises = ({ id, title, at, notes }: Meeting) =>
  notes!.todo.filter(({ done }) => !done).map(todo => ({ ...todo, meet: id, title, day: at }));

const listPromises = () =>
  listMeetings()
    .filter(({ notes }) => notes)
    .slice(0, MOST_SEARCHED)
    .flatMap(openPromises)
    .slice(0, MOST_PROMISES);

function nextMeeting() {
  const next = DayLog.upcoming();
  return next ? { ...next, brief: briefFor(next.title, next.who) } : null;
}

export const home = () => ({
  live: Live.view(),
  list: listMeetings()
    .filter(({ state }) => state !== 'live')
    .map(inShort),
  todo: listPromises(),
  next: nextMeeting(),
  today: today(),
  visit: describeVisit(),
  settings: allSettings(),
});
