import { db, save, now } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import type { Task } from './types.ts';

const TELL_AFTER_MS = 120;
const telling = new Map<string, NodeJS.Timeout>();

const tasksByBot = () => (db.tasks ??= {});

export const listOf = (agentId: string) => (tasksByBot()[agentId] ??= []);
export const allTasks = () =>
  Object.entries(tasksByBot()).flatMap(([agentId, tasks]) => tasks.map(task => ({ agentId, task })));
export const botsWithTasks = () => Object.keys(tasksByBot());

export function taskById(id: string) {
  const found = allTasks().find(({ task }) => task.id === id);
  if (!found) throw new Error('That task is gone');
  return found;
}

export const botOf = (id: string) => db.agents[id];
export const bots = () => Object.values(db.agents).filter(({ kind }) => kind !== 2);
export const botName = (id: string) => db.agents[id]?.name || 'The Bot';
export const isMainBot = (id: string) => id === db.settings.mainAgentId;
export const routinesOf = (agentId: string) =>
  Object.values(db.routines || {}).filter(routine => routine.agentId === agentId && routine.isEnabled);

export const saveTasks = () => save();

export function tellWindow(agentId: string) {
  if (telling.has(agentId)) return;
  const tell = () => {
    telling.delete(agentId);
    Transcript.emitStateChanged(agentId, ['agentTasks']);
  };
  telling.set(agentId, setTimeout(tell, TELL_AFTER_MS));
}

export function touch(agentId: string, task: Task) {
  task.updatedAt = now();
  save();
  tellWindow(agentId);
  return task;
}

export function put(agentId: string, task: Task, patch: Partial<Task> = {}) {
  Object.assign(task, patch);
  for (const field of Object.keys(task) as (keyof Task)[]) if (task[field] === undefined) delete task[field];
  return touch(agentId, task);
}

export function moveTask(task: Task, from: string, to: string) {
  removeTask(task, from);
  listOf(to).push(task);
  tellWindow(from);
}

export function removeTask(task: Task, agentId: string) {
  const tasks = listOf(agentId);
  tasks.splice(tasks.indexOf(task), 1);
}
