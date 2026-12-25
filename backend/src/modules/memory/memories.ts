import { now, rid } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import { pulse } from './activity.ts';
import { agentById, agentIds, keepMemories, memories, refused, saveMemories } from './repository.ts';
import type { PendingMemory } from './types.ts';

const isSame = (one: string, other: string) => one.trim().toLowerCase() === other.trim().toLowerCase();
const tellWindow = () => {
  for (const id of agentIds()) Transcript.emitStateChanged(id, ['memories']);
};

export const confirmed = () => memories().filter(({ status }) => status !== 'proposed');

export function propose(agentId: string, fact: unknown, isAskedFor = false) {
  const text = String(fact || '').trim();
  if (!text) return 'Nothing to remember.';
  pulse(agentId, 'hub:you');
  const known = memories().find(memory => isSame(memory.text, text));
  if (known?.status === 'proposed') return 'Already suggested, waiting for the user.';
  if (known) return 'Already remembered.';
  if (refused().some(one => isSame(one, text)))
    return 'The user already chose not to remember this. Do not suggest it again.';
  const memory = { id: rid('mem_'), text, agentId, createdAt: now() };
  if (isAskedFor) {
    memories().push(memory);
    saveMemories();
    tellWindow();
    return 'Remembered.';
  }
  memories().push({ ...memory, status: 'proposed' });
  saveMemories();
  return 'Suggested to the user. It becomes a memory once they keep it. Carry on, no need to wait or mention it.';
}

export function resolve(id: string, isKept: boolean) {
  const memory = memories().find(one => one.id === id && one.status === 'proposed');
  if (!memory) return false;
  if (isKept) {
    delete memory.status;
    memory.createdAt = now();
  } else {
    keepMemories(one => one !== memory);
    refused().push(memory.text);
  }
  saveMemories();
  tellWindow();
  return true;
}

export function forgetQuietly(id: string) {
  keepMemories(memory => memory.id !== id);
  saveMemories();
}

export function forget(id: string) {
  if (!memories().some(memory => memory.id === id)) return false;
  forgetQuietly(id);
  tellWindow();
  return true;
}

export const pendingItems = (): PendingMemory[] =>
  memories()
    .filter(({ status }) => status === 'proposed')
    .map(({ id, agentId, text, createdAt }) => ({
      id,
      kind: 'memory',
      botName: agentById(agentId)?.name || 'Brok',
      botId: agentId,
      summary: text,
      ts: createdAt,
    }));
