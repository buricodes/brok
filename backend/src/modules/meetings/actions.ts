import * as DayLog from '../day/index.ts';
import { dropAudio } from './audio.ts';
import { callSeen, notNow } from './calls.ts';
import { changed } from './changes.ts';
import { finish } from './finish.ts';
import * as Join from './join/index.ts';
import * as Live from './live/index.ts';
import * as Notes from './notes/index.ts';
import { offers } from './offers.ts';
import { allSettings, home, inFull, inShort } from './overview.ts';
import { givePromise, tickPromise } from './promises.ts';
import { deleteMeeting, getMeeting, listMeetings, saveMeetings, setSettings } from './repository.ts';
import type { LiveChanges, NewMeeting, NewMeetingSettings } from './types.ts';
import { writeUp } from './writeUp.ts';

interface Given {
  id: string;
}

const LONGEST_TITLE = 120;
const LONGEST_NAME = 40;
const DONE = { ok: true };

function start({ title, kind, app }: NewMeeting) {
  offers.call = null;
  const next = DayLog.upcoming(true);
  const { id } = Live.start({ title: title || next?.title || '', kind, app: app || '' });
  return { id, live: Live.view() };
}

async function catchUp() {
  const live = Live.view();
  if (!live) throw new Error('No meeting is running');
  return { text: await Notes.catchUp(live.lines, live.secs) };
}

async function stop() {
  const [last] = listMeetings();
  return inFull(!Live.current() && last?.endedAt ? last : await finish());
}

function writeAgain({ id }: Given) {
  const meeting = getMeeting(id);
  if (meeting.state !== 'writing') {
    meeting.state = 'writing';
    writeUp(meeting.id);
    changed();
  }
  return inFull(meeting);
}

function rename({ id, title }: Given & { title?: unknown }) {
  const meeting = getMeeting(id);
  const wanted = String(title || '').trim();
  meeting.title = wanted.slice(0, LONGEST_TITLE) || meeting.title;
  saveMeetings();
  changed();
  return inShort(meeting);
}

function namePerson({ id, key: speaker, name }: Given & { key?: unknown; name?: unknown }) {
  const meeting = getMeeting(id);
  const key = String(speaker);
  if (!/^[cm]\d+$/.test(key)) throw new Error('Unknown speaker');
  const wanted = String(name || '')
    .trim()
    .slice(0, LONGEST_NAME);
  if (wanted) meeting.people[key] = wanted;
  else delete meeting.people[key];
  saveMeetings();
  changed();
  return inFull(meeting);
}

async function draftMail({
  id,
  to,
  subject,
  body,
}: Given & { to?: unknown; subject?: unknown; body?: unknown }) {
  const Email = await import('../email/index.ts');
  const meeting = getMeeting(id);
  const mail = { to: String(to || '').trim(), subject: String(subject || ''), body: String(body || '') };
  meeting.mail = mail;
  saveMeetings();
  if (!mail.to) throw new Error('Add an email address first');
  return { text: await Email.draft(mail) };
}

function remove({ id }: Given) {
  getMeeting(id);
  deleteMeeting(id);
  dropAudio(id);
  saveMeetings();
  changed();
  return DONE;
}

function removeAudio({ id }: Given) {
  dropAudio(getMeeting(id).id);
  changed();
  return DONE;
}

function changeSettings({ calendar, ...others }: NewMeetingSettings & { calendar?: unknown }) {
  setSettings(others);
  if (calendar !== undefined) DayLog.setSettings({ calendar });
  return allSettings();
}

export const OPS = {
  ...Join.OPS,
  'meet-home': home,
  'meet-start': start,
  'meet-set': (changes: LiveChanges) => {
    Live.change(changes);
    return DONE;
  },
  'meet-mark': () => {
    Live.mark();
    return DONE;
  },
  'meet-catch-up': catchUp,
  'meet-stop': stop,
  'meet-write': writeAgain,
  'meet-get': ({ id }: Given) => inFull(getMeeting(id)),
  'meet-title': rename,
  'meet-person': namePerson,
  'meet-done': tickPromise,
  'meet-give': givePromise,
  'meet-ask': ({ q }: { q?: unknown }) => Notes.ask(q),
  'meet-draft': async ({ id }: Given) => ({ mail: await Notes.followUp(id) }),
  'meet-mail': draftMail,
  'meet-delete': remove,
  'meet-drop-audio': removeAudio,
  'meet-settings': changeSettings,
  'meet-call': callSeen,
  'meet-not-now': notNow,
};
