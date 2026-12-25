import { now, rid } from '../../lib/store.ts';
import { stepsFrom } from './plans.ts';
import { listOf, touch } from './repository.ts';
import { adopt } from './turns.ts';
import { wireList } from './wires.ts';
import { marker, titleFrom } from './wording.ts';
import type { Task, TaskChange } from './types.ts';

const KEEP_DONE_MS = 30 * 24 * 60 * 60_000;
const NAME_LENGTH = 120;
const DESCRIPTION_LENGTH = 600;
const NOTE_LENGTH = 300;
const MOST_NOTES = 30;

function forgetOld(tasks: Task[]) {
  const oldest = now() - KEEP_DONE_MS;
  const isOld = ({ status, doneAt }: Task) => status === 'done' && (doneAt || 0) < oldest;
  tasks.splice(0, tasks.length, ...tasks.filter(task => !isOld(task)));
}

function ownTask(agentId: string, id: string) {
  const task = listOf(agentId).find(known => known.id === id);
  if (!task) throw new Error(`No task ${id}. Use list_tasks to see your tasks.`);
  return task;
}

function newTask(agentId: string, name: string | undefined, isByBot: boolean) {
  const current = isByBot && name ? adopt(agentId) : null;
  if (current) {
    current.own = true;
    return current;
  }
  if (!name) throw new Error('A new task needs a name.');
  const task: Task = {
    id: rid('tsk_'),
    name: '',
    description: '',
    status: 'open',
    state: 'open',
    createdAt: now(),
    ...(isByBot ? { own: true } : {}),
  };
  listOf(agentId).push(task);
  forgetOld(listOf(agentId));
  return task;
}

function setStatus(task: Task, status?: string) {
  if (status !== 'open' && status !== 'done') return;
  task.status = status;
  task.doneAt = status === 'done' ? now() : undefined;
  if (status === 'done') task.state = 'done';
  else if (task.state === 'done') task.state = 'open';
}

function addNote(task: Task, note: string) {
  task.unreadPreview = String(note).slice(0, NOTE_LENGTH);
  task.unreadAt = now();
  task.unreadEntryId = 'note_' + task.unreadAt;
  task.log = [...(task.log || []), { at: now(), t: task.unreadPreview }].slice(-MOST_NOTES);
}

export function upsert(agentId: string, change: TaskChange, isByBot = false): Task {
  const { id, name, description, status, note, steps, step } = change;
  const task = id ? ownTask(agentId, id) : newTask(agentId, name, isByBot);
  if (name) task.name = String(name).slice(0, NAME_LENGTH);
  if (description !== undefined) task.description = String(description).slice(0, DESCRIPTION_LENGTH);
  setStatus(task, status);
  if (steps || step) task.plan = stepsFrom(task, steps, step);
  if (note) addNote(task, note);
  return touch(agentId, task);
}

function changeOwn(agentId: string, id: string, change: (task: Task) => void) {
  const task = ownTask(agentId, id);
  change(task);
  touch(agentId, task);
  return wireList(agentId).tasks;
}

export const markDone = (agentId: string, id: string) =>
  changeOwn(agentId, id, task => Object.assign(task, { status: 'done', state: 'done', doneAt: now() }));

export const markRead = (agentId: string, id: string) =>
  changeOwn(agentId, id, task => {
    delete task.unreadPreview;
    delete task.unreadAt;
    delete task.unreadEntryId;
  });

export const setPinned = (agentId: string, id: string, isPinned: boolean) =>
  changeOwn(agentId, id, task => {
    task.pinnedAt = isPinned ? now() : undefined;
  });

export function summary(agentId: string) {
  const open = listOf(agentId).filter(({ status }) => status !== 'done');
  const short = open.map(({ id, name, description }) => ({ id, name, description }));
  return JSON.stringify(short, null, 1);
}

export function fromMessage(agentId: string, text: string, taskId?: string) {
  const isKnown = taskId && listOf(agentId).some(({ id }) => id === taskId);
  const change = isKnown
    ? { id: taskId, status: 'open' }
    : { name: titleFrom(text), description: String(text).trim().slice(0, 2000) };
  return `${marker(upsert(agentId, change))}\n\n${text}`;
}
