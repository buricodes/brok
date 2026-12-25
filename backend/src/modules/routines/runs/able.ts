import { now } from '../../../lib/store.ts';
import { Control } from '../../bots/index.ts';
import * as Models from '../../models/index.ts';
import type { Routine } from '../types.ts';

const RUN_IS_STALE_AFTER = 6 * 60 * 60_000;

export const isOutOfUsage = (agentId: string) => !Models.covered(agentId, { routine: true });
export const isStopped = (agentId: string) => isOutOfUsage(agentId) || !!Control.blocked(agentId);
export const isRunning = (routine: Routine) =>
  routine.runs.some(run => run.status === 'running' && now() - run.startedAt < RUN_IS_STALE_AFTER);
