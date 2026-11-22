// Routines: cron-scheduled prompts a Bot runs on its own.
import { createRequire } from 'node:module';
import { db, save, now, rid } from './store.mjs';
import * as T from './transcript.mjs';

const require = createRequire(import.meta.url);
const cronParser = require('cron-parser');
const cronstrue = require('cronstrue');

const changed = agentId => T.emitStateChanged(agentId, ['automations', 'routines', 'agentTasks']);
const list = agentId => Object.values(db.routines).filter(r => r.agentId === agentId);
export const MORNING = '@morning';
const MORNING_FROM_HOUR = 4;
const valid = (s) => s === MORNING || nextRun(s) !== undefined;
export function nextRun(schedule, tz) {
  if (schedule === MORNING) return undefined;
  try { return cronParser.parseExpression(schedule, tz ? { tz } : {}).next().getTime(); } catch { return undefined; }
}
export const describe = s => { if (s === MORNING) return 'When you first open your Mac each morning'; try { return cronstrue.toString(s); } catch { return s; } };

export function create(agentId, { name, prompt, schedule, description }) {
  if (!valid(schedule)) throw new Error(`Invalid schedule: ${schedule}`);
  const r = { id: rid('rt_'), agentId, name, prompt, schedule, triggerDescription: description || describe(schedule),
    isEnabled: true, createdAt: now(), runs: [] };
  db.routines[r.id] = r; save(); changed(agentId); return r;
}
export function update(id, patch) {
  const r = db.routines[id]; if (!r) throw new Error('No such routine');
  if (patch.schedule && !valid(patch.schedule)) throw new Error(`Invalid schedule: ${patch.schedule}`);
  Object.assign(r, Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)));
  if (patch.schedule && !patch.description) r.triggerDescription = describe(r.schedule);
  save(); changed(r.agentId); return r;
}
export function remove(id) { const a = db.routines[id]?.agentId; delete db.routines[id]; save(); if (a) changed(a); }
export const forAgent = list;

export function record(r) {
  return { id: r.id, name: r.name, prompt: r.prompt, trigger: r.schedule === MORNING ? { type: 'manual' } : { type: 'cron', schedule: r.schedule }, schedule: r.schedule,
    triggerDescription: r.triggerDescription, isEnabled: r.isEnabled, createdAt: r.createdAt, filePath: '',
    runs: r.runs.slice(-20), ...(r.isEnabled ? { nextRunAt: nextRun(r.schedule) } : {}), agentId: r.agentId };
}
export const wire = r => ({ automationId: r.id, recordJson: JSON.stringify(record(r)), viewerPermissions: { allowedActions: [1, 2, 3, 4] } });
export const routineWire = r => ({ automationId: r.id, routineId: r.id, name: r.name, triggerDescription: r.triggerDescription,
  schedule: r.schedule, isEnabled: r.isEnabled, nextRunAtMs: BigInt(r.isEnabled ? nextRun(r.schedule) ?? 0 : 0), createdAtMs: BigInt(r.createdAt),
  runAsIsViewer: true, recordJson: JSON.stringify(record(r)), viewerPermissions: { allowedActions: [1, 2, 3, 4] } });

// ---- scheduler --------------------------------------------------------------
let runTurn = null;
let onReport = null;
export function startScheduler(fn, report) {
  runTurn = fn; onReport = report;
  for (const r of Object.values(db.routines)) r.lastCheck ??= now();
  setInterval(tick, 20_000); tick();
}
function tick() {
  const t = now();
  for (const r of Object.values(db.routines)) {
    if (!r.isEnabled || !db.agents[r.agentId] || r.schedule === MORNING) continue;
    let due;
    try { due = cronParser.parseExpression(r.schedule, { currentDate: new Date(r.lastCheck ?? t) }).next().getTime(); } catch { continue; }
    if (due <= t) { r.lastCheck = t; runNow(r.id, 'schedule'); }
  }
  save();
}
export function wake() {
  const d = new Date();
  if (d.getHours() < MORNING_FROM_HOUR) return 0;
  const today = d.toDateString();
  let n = 0;
  for (const r of Object.values(db.routines)) {
    if (!r.isEnabled || r.schedule !== MORNING || !db.agents[r.agentId] || r.lastMorning === today) continue;
    r.lastMorning = today; runNow(r.id, 'schedule'); n++;
  }
  save();
  return n;
}
export function runNow(id, why = 'manual') {
  const r = db.routines[id]; if (!r || !runTurn) return;
  const run = { id: rid('run_'), startedAt: now(), reason: why, status: 'running' };
  r.runs.push(run); r.lastCheck = now(); save(); changed(r.agentId);
  T.append(r.agentId, { kind: 'notice', text: `Running routine “${r.name}”` });
  runTurn(r.agentId, seed(r, why), (ok, said) => {
    run.status = ok ? 'completed' : 'failed'; run.finishedAt = now();
    r.recent = [...(r.recent || []), { at: run.startedAt, ok, said: (said || '').slice(0, RECENT_CHARS) }].slice(-RECENT_RUNS);
    r.runs = r.runs.slice(-50);
    save(); changed(r.agentId); onReport?.(r.agentId, r.name, said);
  });
}
const RECENT_RUNS = 3;
const RECENT_CHARS = 1500;
function seed(r, why) {
  const past = (r.recent || []).filter(x => x.said);
  return [
    `[Brok routine “${r.name}” is running now (${why === 'schedule' ? 'scheduled: ' + r.triggerDescription : 'run on request'}).]`,
    'This run is a fresh session: your earlier chat is not loaded. Rely on your memories, skills and the files in your folder for context, and save anything the next run needs (seen items, progress) there.',
    past.length ? 'What your last runs of this routine reported:\n' + past.map(x => `- ${new Date(x.at).toLocaleString()}${x.ok ? '' : ' (failed)'}: ${x.said}`).join('\n') : '',
    r.prompt,
  ].filter(Boolean).join('\n\n');
}
