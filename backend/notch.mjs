import { db, now } from './store.mjs';
import * as Engine from './engine.mjs';
import * as Brain from './brain.mjs';
import * as Inbox from './inbox.mjs';
import * as Attention from './attention.mjs';
import * as Memory from './memory.mjs';
import * as Routines from './routines.mjs';
import * as Accounts from './accounts.mjs';
import * as SpeakIn from './speakin.mjs';
import * as MacControl from './mac.mjs';
import * as DayLog from './day.mjs';
import { notchState as meetState } from './meetops.mjs';
import { stepWord } from './stepkind.mjs';

const since = new Map();
let dayAt = 0;
let dayLast = null;
const dayState = () => {
  if (Date.now() - dayAt > 15_000) {
    dayAt = Date.now();
    try {
      dayLast = DayLog.notchState();
    } catch {
      dayLast = null;
    }
  }
  return dayLast;
};

const face = a => ({
  id: a.id,
  name: a.name,
  color: a.faceColor || a.avatarColor || '',
  shape: a.avatarShape || '',
});

function nextRoutine() {
  let best = null;
  for (const r of Object.values(db.routines || {})) {
    if (!r.isEnabled || !db.agents[r.agentId]) continue;
    const at = Routines.nextRun(r.schedule);
    if (at && (!best || at < best.at)) best = { at, name: r.name, botId: r.agentId };
  }
  return best;
}

export function state() {
  const t = now();
  const running = Engine.runningIds().filter(id => db.agents[id]);
  for (const id of [...since.keys()]) if (!running.includes(id)) since.delete(id);
  for (const id of running) if (!since.has(id)) since.set(id, t);
  const steps = Brain.live(0, []).steps;
  const working = running.map(id => {
    const own = steps.filter(s => s.botId === id && s.at >= since.get(id) - 1000);
    const last = own[own.length - 1];
    const kind = last ? last.kind : 'think';
    return {
      ...face(db.agents[id]),
      startedAt: since.get(id),
      step: last ? last.summary || last.name : 'Thinking',
      kind,
      word: stepWord(kind),
      steps: own.slice(-6).map(s => s.summary || s.name),
    };
  });
  const ready = Inbox.list()
    .filter(i => !i.read && !i.feed && (i.section === 'done' || i.section === 'heads'))
    .slice(0, 3)
    .map(i => ({
      id: i.id,
      botId: i.botId,
      botName: i.botName,
      title: i.title || i.message,
      message: i.message,
      at: i.at,
      read: !!i.read,
      section: i.section,
    }));
  const plan = Accounts.menuStatus();
  return {
    now: t,
    main: db.settings.mainAgentId,
    bots: Object.values(db.agents)
      .filter(a => a.kind !== 2)
      .map(face),
    working,
    ready,
    unread: Inbox.unread(),
    pending: [...Attention.listPending(), ...Memory.pendingItems()],
    plan: { percent: plan.percent, out: plan.out },
    next: nextRoutine(),
    language: SpeakIn.current(),
    mac: MacControl.progress(),
    day: dayState(),
    meet: meetState(),
  };
}
