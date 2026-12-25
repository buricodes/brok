import { now } from '../../lib/store.ts';
import type { Routine } from '../routines/types.ts';
import { listOf, routinesOf } from './repository.ts';
import type { Task } from './types.ts';

const SHOW_DONE_MS = 3 * 24 * 60 * 60_000;
const toBigInt = (ms?: number) => (ms ? BigInt(ms) : undefined);

function noteWire({ unreadPreview, unreadEntryId, unreadAt }: Task) {
  return unreadPreview ? { unreadEntryId, unreadPreview, unreadAtMs: toBigInt(unreadAt) } : {};
}

const taskWire = (task: Task) => ({
  id: task.id,
  name: task.name,
  description: task.description || '',
  status: task.status,
  updatedAtMs: toBigInt(task.updatedAt),
  ...noteWire(task),
  ...(task.pinnedAt ? { pinnedAtMs: toBigInt(task.pinnedAt) } : {}),
});

function routineWire({ id, name, triggerDescription, runs, createdAt }: Routine) {
  const last = runs?.at(-1);
  const lastAt = last?.finishedAt || last?.startedAt;
  return {
    id: 'auto_' + id,
    name,
    description: triggerDescription || '',
    status: 'open',
    automationId: id,
    updatedAtMs: toBigInt(lastAt || createdAt),
    ...(last ? { lastMessageAtMs: toBigInt(lastAt) } : {}),
  };
}

export function wireList(agentId: string, includeDone = true) {
  const oldest = now() - SHOW_DONE_MS;
  const isShown = ({ status, doneAt }: Task) => status !== 'done' || (includeDone && (doneAt || 0) > oldest);
  return {
    tasks: listOf(agentId).filter(isShown).map(taskWire),
    automationTasks: routinesOf(agentId).map(routineWire),
  };
}
