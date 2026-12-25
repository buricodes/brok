import * as Usage from '../../usage/index.ts';
import type { Routine, UsualRun } from '../types.ts';

const RUNS_COMPARED = 5;

const average = (numbers: number[]) => numbers.reduce((sum, each) => sum + each, 0) / numbers.length;

export function normalOf({ agentId, runs }: Routine): UsualRun | null {
  const usual = runs
    .filter(run => run.status === 'completed' && !run.light)
    .map(run => ({
      cost: run.costUsd ?? Usage.runCost(agentId, run),
      ms: run.finishedAt! - run.startedAt,
    }))
    .filter(({ cost }) => cost > 0)
    .slice(-RUNS_COMPARED);
  if (!usual.length) return null;
  return {
    costUsd: average(usual.map(({ cost }) => cost)),
    ms: average(usual.map(({ ms }) => ms)),
    runs: usual.length,
  };
}
