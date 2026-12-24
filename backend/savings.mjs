import { db, save, now } from './store.mjs';
import * as T from './transcript.mjs';
import * as BX from './box.mjs';
import * as E from './engine.mjs';
import * as R from './routines.mjs';
import * as L from './lighter.mjs';
import * as U from './usage.mjs';

const DAY = 86400_000, SPAN = 14 * DAY, SHARE = .08, WEB_STEPS = 8, LONG_CHAT = 150_000, QUIET_RUNS = 8, KEEP_TIP = 14 * DAY;
const WEB = /^browser|^(webFetch|readWebPage|fetchPage|WebFetch)$/;
const CRON = /^[\d*,/-]+( [\d*,/-]+){4}$/;
const DAILY = /^(\d{1,2}) (\*(?:\/\d+)?|[\d,]+(?:-\d+(?:\/\d+)?)?) (\S+ \S+ \S+)$/;

function webSteps(r) {
  const runs = r.runs.filter(x => x.status === 'completed' && !x.light && x.finishedAt).slice(-5); if (!runs.length) return 0;
  const from = runs[0].startedAt, rows = (db.transcripts[r.agentId] ?? []).filter(x => x.body.kind === 'tool-call' && x.body.timestampMs >= from && WEB.test(x.body.name));
  return Math.round(runs.reduce((n, x) => n + rows.filter(y => y.body.timestampMs >= x.startedAt && y.body.timestampMs <= x.finishedAt).length, 0) / runs.length);
}
const dayTime = s => { const [m, h] = s.split(' '); return `once a day at ${h}:${m.padStart(2, '0')}`; };
const costOf = (r, since) => r.runs.filter(x => x.finishedAt > since).reduce((n, x) => n + (x.costUsd ?? U.runCost(r.agentId, x)), 0);
const perDay = r => { const l = r.runs.filter(x => x.startedAt > now() - 7 * DAY && x.reason !== 'manual' && x.reason !== 'trial'); return l.length / 7; };
function daily(schedule) {
  const m = DAILY.exec(schedule); if (!m) return '';
  const hour = m[2].startsWith('*') ? 9 : Number(/^\d+/.exec(m[2])[0]);
  return `${m[1]} ${hour} ${m[3]}`;
}

export async function state() {
  const since = now() - SPAN, rows = (db.usage ?? []).filter(u => u.at > since), sum = l => l.reduce((n, u) => n + u.costUsd, 0), total = sum(rows);
  const live = Object.values(db.routines).filter(r => db.agents[r.agentId]), costs = live.map(r => ({ r, cost: costOf(r, since) })).sort((a, b) => b.cost - a.cost);
  const share = v => total ? v / total : 0, big = costs.filter(c => share(c.cost) >= SHARE).slice(0, 2);
  const auto = sum(rows.filter(u => u.source === 'automation')), chats = sum(rows.filter(u => u.source === 'user')), named = big.reduce((n, c) => n + c.cost, 0);
  const parts = total ? [...big.map(c => ({ kind: 'routine', bot: db.agents[c.r.agentId].name, name: c.r.name, share: share(c.cost) })), { kind: 'chats', share: share(chats) }, { kind: 'routines', share: share(Math.max(0, auto - named)) }, { kind: 'rest', share: share(Math.max(0, total - chats - Math.max(auto, named))) }].filter(p => p.share >= .005) : [];
  const tips = [], canBox = await BX.available().catch(() => false), undo = db.savings ??= {};
  for (const { r, cost } of costs) {
    const l = r.lighter, bot = r.agentId, base = { id: r.id, bot, name: r.name };
    const known = r.runs.filter(x => x.status === 'completed' && typeof x.quiet === 'boolean').slice(-10), quiet = known.filter(x => x.quiet).length, was = undo[r.id];
    if (was && now() - was.at < KEEP_TIP && r.schedule === was.set) tips.push({ ...base, kind: 'daily', status: 'on', when: dayTime(r.schedule) });
    else if (r.isEnabled && known.length >= QUIET_RUNS && quiet / known.length >= .8 && perDay(r) > 1.2 && daily(r.schedule)) tips.push({ ...base, kind: 'daily', status: 'ask', quiet, of: known.length, less: Math.max(2, Math.round(perDay(r))) });
    if (l && l.status !== 'left' && !(l.status === 'on' && now() - l.since > KEEP_TIP)) { tips.push({ ...base, kind: 'light', share: share(cost), ...l, normal: l.normal || L.normalOf(r), script: undefined }); continue; }
    if (l || !canBox || !r.isEnabled || !(CRON.test(r.schedule) || r.schedule === R.MORNING) || share(cost) < SHARE) continue;
    const normal = L.normalOf(r), steps = webSteps(r);
    if (normal?.runs >= 3 && steps >= WEB_STEPS) tips.push({ ...base, kind: 'light', status: 'ask', share: share(cost), steps, normal });
  }
  for (const a of Object.values(db.agents)) {
    if (a.kind === 2) continue;
    if (a.wantsFresh || T.liveIds().includes(a.id) && undo['fresh:' + a.id]?.at > now() - 20 * 60_000) tips.push({ kind: 'long', id: a.id, bot: a.id, status: 'busy' });
    else if ((a.contextTokens || 0) > LONG_CHAT && E.canHandOver(a.id)) tips.push({ kind: 'long', id: a.id, bot: a.id, status: 'ask', tokens: a.contextTokens });
    else if (undo['fresh:' + a.id] && now() - undo['fresh:' + a.id].at < DAY && a.handover?.at > undo['fresh:' + a.id].at) tips.push({ kind: 'long', id: a.id, bot: a.id, status: 'on' });
  }
  return { parts, tips };
}
function goDaily(id) {
  const r = db.routines[id], next = r && daily(r.schedule); if (!next) throw new Error('That routine changed. Set its time in Routines.');
  (db.savings ??= {})[id] = { was: r.schedule, set: next, at: now() }; R.update(id, { schedule: next });
}
function undoDaily(id) { const was = db.savings?.[id]; if (!was) return; delete db.savings[id]; if (db.routines[id]) R.update(id, { schedule: was.was }); save(); }

const then = f => async x => { await f(String(x.id)); return state(); };
export const OPS = {
  savings: () => state(),
  'save-try': then(L.start), 'save-use': then(L.use), 'save-undo': then(L.undo), 'save-leave': then(L.leave),
  'save-daily': then(goDaily), 'save-daily-undo': then(undoDaily),
  'save-fresh': then(id => { (db.savings ??= {})['fresh:' + id] = { at: now() }; if (!E.canHandOver(id)) throw new Error('That chat cannot start lighter just now.'); db.agents[id].wantsFresh = true; save(); E.startHandover(id); }),
};
