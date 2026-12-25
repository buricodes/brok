import crypto from 'node:crypto';
import { now } from '../../lib/store.ts';
import * as Conditions from './conditions.ts';
import { addNotice, routineWith, save, saveAndTell } from './repository.ts';
import { WEBHOOK } from './schedule.ts';
import type { Routine } from './types.ts';

const KEY_BYTES = 24;
const MOST_CALLS = 8;
const LONGEST_CALL = 300;

export const HOOK_PORT = Number(process.env.BROK_HOOK_PORT || 8800);
export const hookUrl = (routine: Routine) => `http://127.0.0.1:${HOOK_PORT}/hooks/${routine.id}`;

const hashOf = (secret: string) => crypto.createHash('sha256').update(secret);

export function giveNewKey(routine: Routine) {
  const secret = crypto.randomBytes(KEY_BYTES).toString('base64url');
  routine.hookHash = hashOf(secret).digest('hex');
  routine.hookSecret = true;
  addNotice(
    routine.agentId,
    `Web link for “${routine.name}”: POST ${hookUrl(routine)} with the header Authorization: Bearer ${secret} (or add ?key=${secret} to the link). The key is shown only once and the Bot never sees it.`,
  );
}

export function rotateSecret(id: string) {
  const routine = routineWith(id);
  if (routine?.schedule !== WEBHOOK) throw new Error('Not a web link routine');
  giveNewKey(routine);
  save();
}

export function checkHook(id: string, secret?: string | null) {
  const routine = routineWith(id);
  if (routine?.schedule !== WEBHOOK || !routine.hookHash || !secret) return null;
  const isRight = crypto.timingSafeEqual(
    hashOf(String(secret)).digest(),
    Buffer.from(routine.hookHash, 'hex'),
  );
  return isRight ? routine : null;
}

export function called(routine: Routine, given: string) {
  const text = String(given).replace(/\s+/g, ' ').slice(0, LONGEST_CALL);
  routine.calls = [...(routine.calls || []), { at: now(), text }].slice(-MOST_CALLS);
  const isWanted = Conditions.call(routine.when, given);
  if (!isWanted) routine.passed = (routine.passed || 0) + 1;
  saveAndTell(routine.agentId);
  return isWanted;
}
