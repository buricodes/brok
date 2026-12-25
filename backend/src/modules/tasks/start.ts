import * as Transcript from '../../lib/transcript.ts';
import { dispatch } from './queue.ts';
import { allTasks, botsWithTasks, saveTasks, tellWindow } from './repository.ts';
import { useWorkers } from './running.ts';
import type { Task, Workers } from './types.ts';

const AFTER_TURN_MS = 600;
const AFTER_START_MS = 6000;

function wasInterrupted({ status, state, sentAt, startedAt, picking }: Task) {
  if (status === 'done') return false;
  return state === 'work' || !!(state === 'next' && sentAt && !startedAt && picking);
}

function holdInterrupted() {
  for (const { task } of allTasks()) {
    if (wasInterrupted(task)) Object.assign(task, { state: 'held', why: 'restart' });
    if (task.picking) delete task.picking;
  }
  saveTasks();
}

export function wire(workers: Workers) {
  useWorkers(workers);
  holdInterrupted();
  Transcript.onLive((agentId, isLive) => {
    tellWindow(agentId);
    if (!isLive) setTimeout(() => dispatch(agentId), AFTER_TURN_MS);
  });
  setTimeout(() => botsWithTasks().forEach(dispatch), AFTER_START_MS).unref();
}
