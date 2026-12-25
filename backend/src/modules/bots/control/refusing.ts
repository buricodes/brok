import { now } from '../../../lib/store.ts';
import * as Transcript from '../../../lib/transcript.ts';
import * as Inbox from '../../inbox/index.ts';
import { isLead } from '../repository.ts';
import type { Stop } from '../types.ts';
import { isPaused, nameOf } from './pausing.ts';
import { limitReached } from './spending.ts';

const TELL_AGAIN_MS = 6 * 60 * 60_000;
const told = new Map<string, number>();

export function blocked(id: string): Stop | null {
  if (isLead(id)) return null;
  if (isPaused(id)) return { reason: 'paused', kind: 'paused' };
  const reason = limitReached(id);
  return reason ? { reason, kind: 'cap' } : null;
}

export function refuse(id: string, transcriptId: string | null | undefined, { kind, reason }: Stop) {
  const text =
    kind === 'paused'
      ? `${nameOf(id)} is paused. Resume it in Settings, Bots, or ask Brok to resume it.`
      : `${nameOf(id)} stopped because it reached ${reason}. Raise the limit in Settings, Bots to keep going.`;
  Transcript.append(transcriptId || id, { kind: 'notice', text });
  if (kind !== 'cap' || now() - (told.get(id) || 0) <= TELL_AGAIN_MS) return;
  told.set(id, now());
  Inbox.add({
    botId: id,
    section: 'errors',
    title: 'Usage limit reached',
    message: text,
    key: `cap:${id}`,
  });
}
