import type { RoutineRun } from '../routines/types.ts';
import { usageRows } from './repository.ts';

const MOST_APART = 20_000;

export function runCost(agentId: string, { finishedAt }: Pick<RoutineRun, 'finishedAt'>) {
  if (!finishedAt) return 0;
  const row = usageRows().findLast(
    each =>
      each.agentId === agentId && each.source === 'automation' && Math.abs(each.at - finishedAt) < MOST_APART,
  );
  return row?.costUsd || 0;
}
