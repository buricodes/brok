import { now } from '../../lib/store.ts';
import { Attention } from '../approvals/index.ts';
import { dispatch, dispatchSoon, frontOf } from './queue.ts';
import { botName, put, removeTask, saveTasks, taskById, tellWindow } from './repository.ts';
import { halt, isBusy, isRunning, taskOf, theWorkers } from './running.ts';
import type { MoveAnswer, MoveAsked, Task } from './types.ts';

type Move = (agentId: string, task: Task, asked: MoveAsked) => MoveAnswer;

const NOTE_LENGTH = 1000;
const MOST_NOTES = 30;

function first(agentId: string, task: Task) {
  const front = frontOf(agentId);
  const current = taskOf(agentId);
  if (current && current.id !== task.id && current.state === 'work') {
    put(agentId, current, { order: front });
    put(agentId, task, { state: 'next', why: undefined, order: front - 1 });
    halt(agentId, current, true);
    return { text: `${botName(agentId)} is switching to this now` };
  }
  put(agentId, task, { state: 'next', why: undefined, order: front });
  dispatch(agentId);
  const when = isRunning(agentId, task) ? 'is on it now' : 'does this next';
  return { text: `${botName(agentId)} ${when}` };
}

function carry(agentId: string, task: Task) {
  put(agentId, task, { state: 'next', why: undefined, ask: undefined });
  dispatch(agentId);
  return { text: `Back with ${botName(agentId)}` };
}

function hold(agentId: string, task: Task) {
  if (!halt(agentId, task)) put(agentId, task, { state: 'held', why: 'stopped' });
  return { text: `${botName(agentId)} stopped` };
}

function finish(agentId: string, task: Task) {
  const { state, ask, why } = task;
  put(agentId, task, {
    prev: { state: state === 'work' ? 'next' : state || 'open', ask, why },
    status: 'done',
    state: 'done',
    doneAt: now(),
    ask: undefined,
    ticked: true,
    unreadPreview: undefined,
    unreadAt: undefined,
    unreadEntryId: undefined,
  });
  halt(agentId, task);
  return { undo: true };
}

const NOT_DONE = { status: 'open', doneAt: undefined, ticked: undefined, prev: undefined };

function undo(agentId: string, task: Task) {
  if (task.status !== 'done') return {};
  const { state, ask, why }: NonNullable<Task['prev']> = task.prev || { state: 'held' };
  put(agentId, task, { ...NOT_DONE, state, ask, why });
  dispatchSoon(agentId);
  return {};
}

function reopen(agentId: string, task: Task) {
  put(agentId, task, { ...NOT_DONE, state: 'held', why: 'reopened' });
  return { text: 'Open again. Press Carry on when you want it to continue' };
}

function remove(agentId: string, task: Task) {
  halt(agentId, task);
  removeTask(task, agentId);
  saveTasks();
  tellWindow(agentId);
  return {};
}

function tellNow(agentId: string, text: string) {
  const asked = Attention.listPending().find(({ botId, kind }) => botId === agentId && kind === 'question');
  if (asked) theWorkers()!.answer(agentId, asked.id, text);
  else theWorkers()!.say(agentId, text);
  return { text: `${botName(agentId)} reads this next` };
}

function tell(agentId: string, task: Task, asked: MoveAsked) {
  const text = String(asked.text || '').trim();
  if (!text) throw new Error('Nothing to send');
  const note = { at: now(), me: true, t: text.slice(0, NOTE_LENGTH) };
  put(agentId, task, { log: [...(task.log || []), note].slice(-MOST_NOTES) });
  if (isRunning(agentId, task)) return tellNow(agentId, text);
  put(agentId, task, {
    inbox: [...(task.inbox || []), text],
    status: 'open',
    state: 'next',
    why: undefined,
    ask: undefined,
    doneAt: undefined,
    order: task.state === 'next' ? task.order : frontOf(agentId),
  });
  const wasBusy = isBusy(agentId);
  dispatch(agentId);
  const when = wasBusy ? 'is busy and reads this after the current job' : 'is on it';
  return { text: `${botName(agentId)} ${when}` };
}

const MOVES: Record<string, Move> = { first, carry, hold, finish, undo, reopen, remove, tell };

export function move(what: string, asked: MoveAsked) {
  if (!Object.hasOwn(MOVES, what)) throw new Error('Unknown action');
  const { agentId, task } = taskById(String(asked.id || ''));
  return MOVES[what]!(agentId, task, asked);
}
