import { now } from '../../lib/store.ts';
import { createTask, giveShortName } from './creating.ts';
import { dispatchSoon } from './queue.ts';
import { listOf, put } from './repository.ts';
import { beginJob, endJob, jobOf, taskOf } from './running.ts';
import { markedIds, question } from './wording.ts';
import type { Job, Task } from './types.ts';

const LONG_TURN_MS = Number(process.env.BROK_TASK_MS) || 60_000;
const RESULT_LENGTH = 6000;
const FROM_BROK = /^\[Brok (system|reflection)\]/;
const TRY_AGAIN = /^\[Brok system\] Your last attempt/;

function taskFor(agentId: string, text: string) {
  const ids = markedIds(text);
  const tasks = listOf(agentId);
  const marked = tasks.findLast(({ id }) => ids.includes(id));
  if (marked || !TRY_AGAIN.test(text)) return marked;
  return tasks.findLast(({ status, why }) => status !== 'done' && why === 'failed');
}

export function turnStart(agentId: string, text: string) {
  if (jobOf(agentId)) return;
  const task = taskFor(agentId, text);
  if (!task && FROM_BROK.test(text)) return;
  const job: Job = { taskId: task?.id, text, at: now(), trail: [], files: [] };
  beginJob(agentId, job);
  if (!task) {
    job.timer = setTimeout(() => promote(agentId), LONG_TURN_MS);
    return;
  }
  put(agentId, task, {
    status: 'open',
    state: 'work',
    startedAt: job.at,
    doneAt: undefined,
    ask: undefined,
    why: undefined,
    prev: undefined,
    trail: task.trail || [],
    files: task.files || [],
  });
}

export function promote(agentId: string) {
  const job = jobOf(agentId);
  if (!job) return null;
  if (job.taskId) return taskOf(agentId);
  clearTimeout(job.timer);
  const from = job.text.match(/fellow Bot “([^”]+)”/)?.[1];
  const task = createTask(agentId, job.text, {
    auto: true,
    state: 'work',
    startedAt: job.at,
    createdAt: job.at,
    trail: job.trail,
    files: job.files,
    ...(job.plan ? { plan: job.plan } : {}),
    ...(from ? { from } : {}),
  });
  job.taskId = task.id;
  put(agentId, task);
  giveShortName(agentId, task, job.text);
  return task;
}

export function adopt(agentId: string) {
  const job = jobOf(agentId);
  if (!job || job.adopted) return null;
  const task = taskOf(agentId);
  if (task && !task.auto) return null;
  job.adopted = true;
  return task || promote(agentId);
}

function endOf(task: Task, job: Job, ok: boolean, said?: string): Partial<Task> {
  const result = String(said || '').slice(0, RESULT_LENGTH);
  const ask = question(said);
  if (task.status === 'done') return { state: 'done', result: result || task.result };
  if (job.stopped) return job.swap ? { state: 'next', why: undefined } : { state: 'held', why: 'stopped' };
  if (!ok)
    return {
      state: 'need',
      why: 'failed',
      ask: 'I ran into a problem and had to stop. Shall I try again?',
    };
  if (ask) return { state: 'need', why: 'asked', ask, result };
  if (task.own) return { state: 'open', result };
  return { state: 'done', status: 'done', doneAt: now(), result };
}

export function turnEnd(agentId: string, ok: boolean, said?: string) {
  const job = jobOf(agentId);
  const task = taskOf(agentId);
  endJob(agentId);
  clearTimeout(job?.timer);
  if (job && task) put(agentId, task, endOf(task, job, ok, said));
  dispatchSoon(agentId);
}

export function refused(agentId: string, text: string, why: string) {
  const ids = markedIds(text);
  for (const task of listOf(agentId))
    if (ids.includes(task.id))
      put(agentId, task, { state: 'held', why: why === 'paused' ? 'paused' : 'limit' });
}

export function stopping(agentId: string) {
  const job = jobOf(agentId);
  if (job) job.stopped = true;
}
