import { rid } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import * as Attention from './attention.ts';
import { nameOf } from './repository.ts';
import { load, store } from './secretFile.ts';
import type { Row } from '../../types/data.ts';

export { load };

interface Waiting {
  agentId: string;
  name: string;
  row: Row;
  resolve: (answer: string) => void;
}
interface SecretAsk {
  name: string;
  label?: string;
  help?: string;
}

const waiting = new Map<string, Waiting>();

export const validName = (name: string) => /^[A-Z_][A-Z0-9_]{0,63}$/.test(name);
export const names = (agentId: string) => Object.keys(load(agentId));

export function request(agentId: string, { name, label, help }: SecretAsk): Promise<string> {
  if (!validName(name)) throw new Error('Secret name must look like MY_API_KEY');
  const secretRequest = {
    label: label || name,
    ...(help ? { description: help } : {}),
    target: { kind: 'bot-secret', name, varName: name },
  };
  const row = Transcript.append(agentId, {
    id: rid('sec_'),
    kind: 'send-message',
    message: { type: 'secret-request', secretRequest },
  });
  Attention.addPending({
    id: row.entryId,
    botId: agentId,
    botName: nameOf(agentId),
    kind: 'secret',
    summary: label || name,
  });
  return new Promise(resolve => waiting.set(row.entryId, { agentId, name, row, resolve }));
}

export function submit(entryId: string, value: string) {
  const asked = waiting.get(entryId);
  if (!asked) return false;
  const { agentId, name, row, resolve } = asked;
  waiting.delete(entryId);
  Attention.removePending(entryId);
  store(agentId, name, value);
  Transcript.update(agentId, row, { secretProvided: true });
  resolve(
    `The user provided ${name}. It is saved privately; use it as $${name} (in this turn run \`set -a; . ./.secrets.env; set +a\` first). Never print it.`,
  );
  return true;
}

export function cancel(agentId: string) {
  for (const [entryId, asked] of waiting) {
    if (asked.agentId !== agentId) continue;
    waiting.delete(entryId);
    Attention.removePending(entryId);
    asked.resolve('The user did not provide the secret.');
  }
}
