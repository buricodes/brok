import { db, save, now, rid } from './store.mjs';
import * as T from './transcript.mjs';

const KEEP_DONE_MS = 3 * 24 * 60 * 60_000;
const list = (agentId) => ((db.tasks ??= {})[agentId] ??= []);
const changed = (agentId) => T.emitStateChanged(agentId, ['agentTasks']);
const big = (ms) => (ms ? BigInt(ms) : undefined);

function prune(tasks) {
  const cutoff = now() - 30 * 24 * 60 * 60_000;
  for (let i = tasks.length - 1; i >= 0; i--) if (tasks[i].status === 'done' && (tasks[i].doneAt || 0) < cutoff) tasks.splice(i, 1);
}

function wire(t) {
  return {
    id: t.id, name: t.name, description: t.description || '', status: t.status, updatedAtMs: big(t.updatedAt),
    ...(t.unreadPreview ? { unreadEntryId: t.unreadEntryId, unreadPreview: t.unreadPreview, unreadAtMs: big(t.unreadAt) } : {}),
    ...(t.pinnedAt ? { pinnedAtMs: big(t.pinnedAt) } : {}),
  };
}

function routineTask(r) {
  const last = r.runs?.at(-1);
  return { id: 'auto_' + r.id, name: r.name, description: r.triggerDescription || '', status: 'open', automationId: r.id,
    updatedAtMs: big(last?.finishedAt || last?.startedAt || r.createdAt), ...(last ? { lastMessageAtMs: big(last.finishedAt || last.startedAt) } : {}) };
}

export function wireList(agentId, includeDone = true) {
  const cutoff = now() - KEEP_DONE_MS;
  const tasks = list(agentId).filter((t) => t.status !== 'done' || (includeDone && (t.doneAt || 0) > cutoff)).map(wire);
  const automationTasks = Object.values(db.routines || {}).filter((r) => r.agentId === agentId && r.isEnabled).map(routineTask);
  return { tasks, automationTasks };
}

function find(agentId, id) {
  const t = list(agentId).find((x) => x.id === id);
  if (!t) throw new Error(`No task ${id}. Use list_tasks to see your tasks.`);
  return t;
}

function touch(agentId, t) { t.updatedAt = now(); save(); changed(agentId); return t; }

export function upsert(agentId, { id, name, description, status, note }) {
  let t;
  if (id) t = find(agentId, id);
  else {
    if (!name) throw new Error('A new task needs a name.');
    t = { id: rid('tsk_'), name: '', description: '', status: 'open', createdAt: now() };
    list(agentId).push(t);
    prune(list(agentId));
  }
  if (name) t.name = String(name).slice(0, 120);
  if (description !== undefined) t.description = String(description).slice(0, 600);
  if (status === 'open' || status === 'done') { t.status = status; t.doneAt = status === 'done' ? now() : undefined; }
  if (note) { t.unreadPreview = String(note).slice(0, 300); t.unreadAt = now(); t.unreadEntryId = 'note_' + t.unreadAt; }
  return touch(agentId, t);
}

export function markDone(agentId, id) { const t = find(agentId, id); t.status = 'done'; t.doneAt = now(); touch(agentId, t); return wireList(agentId).tasks; }
export function markRead(agentId, id) { const t = find(agentId, id); delete t.unreadPreview; delete t.unreadAt; delete t.unreadEntryId; touch(agentId, t); return wireList(agentId).tasks; }
export function setPinned(agentId, id, pinned) { const t = find(agentId, id); t.pinnedAt = pinned ? now() : undefined; touch(agentId, t); return wireList(agentId).tasks; }

export const summary = (agentId) => JSON.stringify(list(agentId).filter((t) => t.status !== 'done').map((t) => ({ id: t.id, name: t.name, description: t.description })), null, 1);

function titleFrom(text) {
  const line = String(text || '').trim().split('\n')[0].replace(/\s+/g, ' ');
  if (line.length <= 60) return line || 'New task';
  const cut = line.slice(0, 60);
  return cut.slice(0, cut.lastIndexOf(' ') > 30 ? cut.lastIndexOf(' ') : 60) + '…';
}

export function fromMessage(agentId, text, taskId) {
  const known = taskId && list(agentId).find((x) => x.id === taskId);
  const t = known ? upsert(agentId, { id: taskId, status: 'open' }) : upsert(agentId, { name: titleFrom(text), description: String(text).trim().slice(0, 600) });
  return `[Task ${t.id} "${t.name}" from the user's Tasks page. Keep it updated with the task tool using this id: short progress notes as you go, and status done when finished.]\n\n${text}`;
}
