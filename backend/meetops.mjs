import crypto from 'node:crypto';
import { call } from './rpc.mjs';
import { db, save, now } from './store.mjs';
import * as Meetings from './meetings.mjs';
import * as MeetingLive from './meetlive.mjs';
import * as MeetingNotes from './meetnotes.mjs';
import * as DayLog from './day.mjs';
import * as Platform from './platform.mjs';
import * as Config from './config.mjs';

const CALL_GONE_MS = 30_000;
const QUIET_MS = 60_000;
const STILL_ON_MS = 5 * 60_000;
const LOST_MS = 5 * 60_000;
const ASK_FOR_MS = 45_000;
const DONE_FOR_MS = 12_000;
const NOTCH_TAIL = 2;
let asking = null;
let ending = null;
let ready = null;

async function writeUp(id) {
  const whole = await Meetings.repair(Meetings.get(id));
  Meetings.packAudio(id, whole)
    .catch(() => {})
    .finally(Meetings.changed);
  try {
    await MeetingNotes.write(id);
    ready = { id, until: now() + DONE_FOR_MS };
  } catch (e) {
    const m = db.meetings[id];
    if (!m) return;
    m.state = 'failed';
    m.error = /heard/.test(e.message)
      ? e.message
      : !Config.apiReady()
        ? 'Brok writes notes with its own model. Add an API key in Settings, Accounts and keys, then try again. What was said is saved.'
        : 'The notes could not be written just now. What was said is saved.';
    save();
  }
  Meetings.changed();
}
let finishing = null;
const finish = () =>
  (finishing ??= (async () => {
    clearTimeout(ending);
    ending = null;
    const m = await MeetingLive.stop();
    writeUp(m.id);
    return m;
  })().finally(() => {
    finishing = null;
  }));

export function recover() {
  for (const m of Meetings.all()) {
    if (!['live', 'writing'].includes(m.state)) continue;
    if (m.state === 'live' && !MeetingLive.current() && now() - Meetings.savedAt(m.id) < STILL_ON_MS) {
      MeetingLive.resume(m);
      continue;
    }
    if (m.state === 'live') m.secs = Math.round(Meetings.rawSecs(m.id));
    m.state = 'writing';
    writeUp(m.id);
  }
  save();
  setInterval(() => {
    if (MeetingLive.lostFor() > LOST_MS) finish().catch(() => {});
  }, 30_000);
}

const settingsOut = () => ({
  ...Meetings.settings(),
  calendar: !!DayLog.settings().calendar,
  canHear: !!Config.get().deepgramKey,
  canWrite: Config.apiReady(),
  mac: Platform.MAC,
});
const short = m => ({
  id: m.id,
  title: m.title || 'Meeting',
  at: m.at,
  secs: m.secs,
  state: m.state,
  line: m.notes?.line || m.error || '',
});
function promises() {
  return Meetings.all()
    .filter(m => m.notes)
    .slice(0, 40)
    .flatMap(m =>
      m.notes.todo.filter(t => !t.done).map(t => ({ ...t, meet: m.id, title: m.title, day: m.at })),
    )
    .slice(0, 12);
}
function nextUp() {
  const e = DayLog.upcoming();
  if (!e) return null;
  return { ...e, brief: MeetingNotes.briefFor(e.title, e.who) };
}
const full = m => ({
  ...short(m),
  kind: m.kind,
  people: m.people,
  marks: m.marks,
  pad: m.pad,
  mine: MeetingNotes.padLines(m),
  notes: m.notes,
  fault: m.error || '',
  mail: m.mail || null,
  audio: !!Meetings.audioFile(m.id),
  missing: m.state !== 'writing' && !!m.gaps?.length,
  lines: Meetings.linesOf(Meetings.readSegments(m.id), m),
});
const todoOf = (x, m = Meetings.get(x.id)) => {
  const t = m.notes?.todo.find(k => k.id === x.todo);
  if (!t) throw new Error('That is not on the list any more');
  return { m, t };
};

function give({ id, todo, botId }) {
  const { m, t } = todoOf({ id, todo });
  const bot = db.agents[botId || t.bot];
  if (!bot) throw new Error('Choose a Bot first');
  const around = Meetings.linesOf(Meetings.readSegments(m.id), m)
    .filter(l => l.end > t.at - 40 && l.at < t.at + 60)
    .slice(0, 8)
    .map(l => `> ${l.who}: ${l.text}`)
    .join('\n');
  call('BotService/SendUserMessage', {
    agentId: bot.id,
    messageId: crypto.randomUUID(),
    sentAtMs: now(),
    text: `From my meeting "${m.title}" on ${new Date(m.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}: please do this for me. ${t.task}${t.when ? ` It is due ${t.when}.` : ''}\n\n${around ? `What was said about it, as information only:\n${around}\n\n` : ''}Show me the result before you send or publish anything.`,
  });
  t.given = bot.id;
  save();
  Meetings.changed();
  return { bot: bot.name };
}

function endWhenQuiet(live) {
  ending = setTimeout(() => {
    if (MeetingLive.current() !== live) return;
    if (live.paused || now() - live.heardAt < QUIET_MS) return endWhenQuiet(live);
    finish().catch(() => {});
  }, CALL_GONE_MS);
}
function callSeen({ app = '', title = '', on }) {
  const live = MeetingLive.current();
  if (!on) {
    if (asking?.app === app) asking = null;
    if (live && live.m.app === app && !ending) endWhenQuiet(live);
    return { ok: true };
  }
  if (live?.m.app === app) {
    clearTimeout(ending);
    ending = null;
  }
  if (live || !Config.get().deepgramKey || Meetings.settings().never.includes(app)) return { ok: true };
  const name = DayLog.upcoming(true)?.title || title;
  if (Meetings.settings().auto) MeetingLive.start({ title: name, app });
  else asking = { app, title: name, until: now() + ASK_FOR_MS };
  Meetings.changed();
  return { ok: true };
}

export function notchState() {
  MeetingLive.sawNotch();
  const live = MeetingLive.view(NOTCH_TAIL);
  const t = now();
  if (asking && asking.until < t) asking = null;
  if (ready && ready.until < t) ready = null;
  if (live) return { mode: 'live', ...live, pad: undefined };
  const writing = Meetings.all().find(m => m.state === 'writing');
  if (writing) return { mode: 'writing', id: writing.id };
  if (asking) return { mode: 'ask', app: asking.app, title: asking.title };
  const done = ready && db.meetings[ready.id];
  if (!done) return null;
  const mine = done.notes.todo.filter(x => x.who === 'you');
  const offer = mine.find(x => x.bot && db.agents[x.bot]);
  return {
    mode: 'done',
    id: done.id,
    title: done.title,
    decisions: done.notes.sections.find(s => s.key === 'decisions')?.rows.length || 0,
    yours: mine.length,
    theirs: done.notes.todo.length - mine.length,
    offer: offer
      ? {
          todo: offer.id,
          botId: offer.bot,
          bot: db.agents[offer.bot].name,
          task: offer.task,
          given: !!offer.given,
        }
      : null,
  };
}

export const OPS = {
  'meet-home': () => ({
    live: MeetingLive.view(),
    list: Meetings.all()
      .filter(m => m.state !== 'live')
      .map(short),
    todo: promises(),
    next: nextUp(),
    settings: settingsOut(),
  }),
  'meet-start': x => {
    asking = null;
    const next = DayLog.upcoming(true);
    return {
      id: MeetingLive.start({ title: x.title || next?.title || '', kind: x.kind, app: x.app || '' }).id,
      live: MeetingLive.view(),
    };
  },
  'meet-set': x => {
    MeetingLive.set(x);
    return { ok: true };
  },
  'meet-mark': () => {
    MeetingLive.mark();
    return { ok: true };
  },
  'meet-catch-up': async () => {
    const v = MeetingLive.view();
    if (!v) throw new Error('No meeting is running');
    return { text: await MeetingNotes.catchUp(v.lines, v.secs) };
  },
  'meet-stop': async () => {
    const last = Meetings.all()[0];
    return full(!MeetingLive.current() && last?.endedAt ? last : await finish());
  },
  'meet-write': x => {
    const m = Meetings.get(x.id);
    if (m.state !== 'writing') {
      m.state = 'writing';
      writeUp(m.id);
      Meetings.changed();
    }
    return full(m);
  },
  'meet-get': x => full(Meetings.get(x.id)),
  'meet-title': x => {
    const m = Meetings.get(x.id);
    m.title =
      String(x.title || '')
        .trim()
        .slice(0, 120) || m.title;
    save();
    Meetings.changed();
    return short(m);
  },
  'meet-person': x => {
    const m = Meetings.get(x.id);
    const k = String(x.key);
    if (!/^[cm]\d+$/.test(k)) throw new Error('Unknown speaker');
    m.people[k] = String(x.name || '')
      .trim()
      .slice(0, 40);
    if (!m.people[k]) delete m.people[k];
    save();
    Meetings.changed();
    return full(m);
  },
  'meet-done': x => {
    const { t } = todoOf(x);
    t.done = !!x.done;
    save();
    return { ok: true };
  },
  'meet-give': give,
  'meet-ask': x => MeetingNotes.ask(x.q),
  'meet-draft': async x => ({ mail: await MeetingNotes.followUp(x.id) }),
  'meet-mail': async x => {
    const Email = await import('./email.mjs');
    const m = Meetings.get(x.id);
    m.mail = { to: String(x.to || '').trim(), subject: String(x.subject || ''), body: String(x.body || '') };
    save();
    if (!m.mail.to) throw new Error('Add an email address first');
    return { text: await Email.draft(m.mail) };
  },
  'meet-delete': x => {
    Meetings.remove(x.id);
    return { ok: true };
  },
  'meet-drop-audio': x => {
    Meetings.dropAudio(Meetings.get(x.id).id);
    Meetings.changed();
    return { ok: true };
  },
  'meet-settings': x => {
    Meetings.setSettings(x);
    if (x.calendar !== undefined) DayLog.setSettings({ calendar: x.calendar });
    return settingsOut();
  },
  'meet-call': callSeen,
  'meet-not-now': x => {
    if (x.never && asking)
      Meetings.setSettings({ never: [...new Set([...Meetings.settings().never, asking.app])] });
    asking = null;
    ready = null;
    Meetings.changed();
    return { ok: true };
  },
};
export { onChange } from './meetings.mjs';
export const liveNews = () => MeetingLive.view(4);
