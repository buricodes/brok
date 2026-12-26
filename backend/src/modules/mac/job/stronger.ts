import type { Config as Settings } from '../../../types/config.ts';
import { CLAUDE, familyOf } from '../../models/index.ts';
import { modelOf } from './mind.ts';
import type { Job, Report } from './types.ts';

const FAILS_IN_A_ROW = 2;
const SLOW_AFTER_ROUNDS = 18;
const LOOK_AGAIN =
  'Not finished yet: take a fresh look before giving up. If only the user can go on (a sign in, a code, a password, a choice, or they said no), call finish again with the same facts. Otherwise try another way now.';

function strongerThan(mind: Settings): Settings | null {
  const isFirstChoice = mind.apiProvider === 'anthropic' && !mind.macModel;
  if (!isFirstChoice || familyOf(modelOf(mind) || '') !== 'haiku') return null;
  return { ...mind, macModel: CLAUDE.sonnet };
}

function switchTo(job: Job, why: string) {
  const mind = strongerThan(job.mind);
  if (!mind) return false;
  job.mind = mind;
  console.log(`use_mac on ${mind.macModel} from round ${job.rounds + 1}: ${why}`);
  return true;
}

export function noteResult(job: Job, hasFailed: boolean) {
  job.failsInARow = hasFailed ? job.failsInARow + 1 : 0;
  if (job.saidNo) return;
  if (job.failsInARow >= FAILS_IN_A_ROW) switchTo(job, 'steps kept failing');
  else if (job.rounds >= SLOW_AFTER_ROUNDS) switchTo(job, 'taking long');
}

export function secondLook(job: Job, { done }: Report) {
  const isWorthIt = !done && !job.saidNo && switchTo(job, 'gave up');
  return isWorthIt ? LOOK_AGAIN : '';
}
