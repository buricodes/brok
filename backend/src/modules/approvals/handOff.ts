import { rid } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import * as Attention from './attention.ts';
import { nameOf } from './repository.ts';
import type { Row } from '../../types/data.ts';

type Ending = 'superseded' | 'timeout' | 'dismissed' | 'handed_back' | 'cancelled';
interface OpenHandOff {
  requestId: string;
  instruction: string;
  finish: (how: Ending) => void;
}

const WAIT_MS = 20 * 60_000;
const DISMISSED = [3, 'dismissed'];
const open = new Map<string, OpenHandOff>();

export const current = (agentId: string) => {
  const handOff = open.get(agentId);
  return handOff ? { requestId: handOff.requestId, instruction: handOff.instruction } : null;
};

function showCard(agentId: string, requestId: string, instruction: string) {
  Attention.needs(agentId);
  const row = Transcript.append(agentId, {
    id: rid('box_'),
    kind: 'send-message',
    boxRequestId: requestId,
    boxInstruction: instruction,
    message: { type: 'text', content: instruction },
  });
  Attention.pushAlert({
    botId: agentId,
    botName: nameOf(agentId),
    title: 'Your turn on my computer',
    message: `I need a hand on my computer: ${instruction} Open my chat, press Open computer, and press Done when you're finished. If the browser offers to save a password, click Save so I can log in by myself next time.`,
  });
  return row;
}
function closeCard(agentId: string, row: Row, how: Ending) {
  Transcript.update(agentId, row, { boxResolution: how === 'dismissed' ? 'dismissed' : 'handed_back' });
  Transcript.setLive(agentId, Transcript.isLive(agentId));
}

export function request(agentId: string, instruction: string): Promise<Ending> {
  open.get(agentId)?.finish('superseded');
  const requestId = rid('ho_');
  const row = showCard(agentId, requestId, instruction);
  return new Promise(resolve => {
    const timer = setTimeout(() => finish('timeout'), WAIT_MS);
    const finish = (how: Ending) => {
      if (open.get(agentId)?.requestId !== requestId) return;
      open.delete(agentId);
      clearTimeout(timer);
      closeCard(agentId, row, how);
      resolve(how);
    };
    open.set(agentId, { requestId, instruction, finish });
    Transcript.setLive(agentId, true);
  });
}

export function end(agentId: string, requestId?: string, trigger?: number | string) {
  const handOff = open.get(agentId);
  if (!handOff || (requestId && requestId !== handOff.requestId)) return false;
  handOff.finish(DISMISSED.includes(trigger!) ? 'dismissed' : 'handed_back');
  return true;
}
export function cancel(agentId: string) {
  open.get(agentId)?.finish('cancelled');
}
