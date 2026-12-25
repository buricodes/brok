import { now } from '../../lib/store.ts';
import type { AccountLimit } from '../../types/data.ts';
import { currentId } from './folders.ts';
import { allLimits, saveAccounts } from './repository.ts';

const WHOLE_REPLY =
  /^(you['’]ve (hit|reached)\b.*\blimit|claude( ai)? (usage )?limit reached|[\w-]+ limit reached|credit balance is too low)/i;
const LIMIT =
  /(hit|reached)[^.\n]*\blimit\b[^\n]*|[^.\n]*\blimit reached\b[^\n]*|credit balance is too low[^\n]*/i;
const MESSAGE_LENGTH = 240;

function limitIn(text: unknown, ok: boolean) {
  if (typeof text !== 'string') return null;
  if (ok && !WHOLE_REPLY.test(text.trim())) return null;
  return text.match(LIMIT)?.[0] ?? null;
}

export function noteResult(text: unknown, ok: boolean, id: string = currentId()): AccountLimit | null {
  const limits = allLimits();
  const message = limitIn(text, ok);
  if (message !== null) {
    const limit = { message: message.trim().slice(0, MESSAGE_LENGTH), at: now() };
    limits[id] = limit;
    saveAccounts();
    return limit;
  }
  if (ok && limits[id]) {
    delete limits[id];
    saveAccounts();
  }
  return null;
}
