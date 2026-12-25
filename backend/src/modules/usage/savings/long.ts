import { now } from '../../../lib/store.ts';
import * as Transcript from '../../../lib/transcript.ts';
import type { Agent } from '../../../types/data.ts';
import * as Engine from '../../engine/index.ts';
import { DAY } from '../days.ts';
import type { LongTip } from '../types.ts';
import { freshStartAt, keepFreshStart, wantFreshStart } from './repository.ts';

const LONG_CHAT = 150_000;
const LONGEST_START = 20 * 60_000;

function isStarting({ id, wantsFresh }: Agent) {
  if (wantsFresh) return true;
  return Transcript.liveIds().includes(id) && freshStartAt(id)! > now() - LONGEST_START;
}
function hasStarted({ id, handover }: Agent) {
  const startedAt = freshStartAt(id);
  return !!startedAt && now() - startedAt < DAY && handover?.at! > startedAt;
}

export function longTip(bot: Agent): LongTip | null {
  const { id, contextTokens } = bot;
  const base = { kind: 'long', id, bot: id } as const;
  if (isStarting(bot)) return { ...base, status: 'busy' };
  if ((contextTokens || 0) > LONG_CHAT && Engine.canHandOver(id))
    return { ...base, status: 'ask', tokens: contextTokens };
  return hasStarted(bot) ? { ...base, status: 'on' } : null;
}

export function startFresh(id: string) {
  keepFreshStart(id);
  if (!Engine.canHandOver(id)) throw new Error('That chat cannot start lighter just now.');
  wantFreshStart(id);
  Engine.startHandover(id);
}
