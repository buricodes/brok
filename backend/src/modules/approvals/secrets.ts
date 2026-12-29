import crypto from 'node:crypto';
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

const MADE_NAME = /_(SECRET|KEY|TOKEN|PASSWORD|SALT)$/;
const USED_BY_BROK = /^(ANTHROPIC|CLAUDE|BROK)_/;
const RANDOM_BYTES = 32;
export const HOW_TO_USE = '(in this turn run `set -a; . ./.secrets.env; set +a` first). Never print it.';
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

export function keep(agentId: string, value: string) {
  const saved = load(agentId);
  const known = Object.keys(saved).find(name => saved[name] === value);
  if (known) return known;
  let number = 1;
  while (saved[`PASTED_KEY_${number}`]) number++;
  store(agentId, `PASTED_KEY_${number}`, value);
  return `PASTED_KEY_${number}`;
}

export function make(agentId: string, name: string) {
  if (!validName(name)) throw new Error('Secret name must look like MY_API_KEY');
  if (!MADE_NAME.test(name) || USED_BY_BROK.test(name) || name in process.env)
    throw new Error(
      `${name} cannot be used here. Pick your own name that ends in _SECRET, _KEY, _TOKEN, _PASSWORD or _SALT.`,
    );
  if (load(agentId)[name]) throw new Error(`There is already a secret called ${name}. Pick another name.`);
  store(agentId, name, crypto.randomBytes(RANDOM_BYTES).toString('base64url'));
  return `Made ${name}. It is saved privately; use it as $${name} ${HOW_TO_USE}`;
}

export function submit(entryId: string, value: string) {
  const asked = waiting.get(entryId);
  if (!asked) return false;
  const { agentId, name, row, resolve } = asked;
  waiting.delete(entryId);
  Attention.removePending(entryId);
  store(agentId, name, value);
  Transcript.update(agentId, row, { secretProvided: true });
  resolve(`The user provided ${name}. It is saved privately; use it as $${name} ${HOW_TO_USE}`);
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
