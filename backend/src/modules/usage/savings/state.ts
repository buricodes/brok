import { now } from '../../../lib/store.ts';
import type { UsageRow } from '../../../types/data.ts';
import * as BotComputer from '../../computers/index.ts';
import type { Routine } from '../../routines/types.ts';
import { DAY } from '../days.ts';
import { runCost } from '../runCost.ts';
import type { Tip } from '../types.ts';
import { dailyTip } from './daily.ts';
import { LEAST_SHARE, lightTip } from './light.ts';
import { longTip } from './long.ts';
import { bots, liveRoutines, nameOfBot, savings, usageSince } from './repository.ts';

const LOOK_BACK = 14 * DAY;
const MOST_NAMED = 2;
const LEAST_SHOWN = 0.005;

interface Spent {
  routine: Routine;
  cost: number;
}

const sumOf = (rows: UsageRow[]) => rows.reduce((sum, row) => sum + row.costUsd, 0);

function costOf({ agentId, runs }: Routine, since: number) {
  const recent = runs.filter(run => run.finishedAt! > since);
  return recent.reduce((sum, run) => sum + (run.costUsd ?? runCost(agentId, run)), 0);
}

function partsOf(rows: UsageRow[], costs: Spent[]) {
  const total = sumOf(rows);
  if (!total) return [];
  const automation = sumOf(rows.filter(row => row.source === 'automation'));
  const chats = sumOf(rows.filter(row => row.source === 'user'));
  const biggest = costs.filter(({ cost }) => cost / total >= LEAST_SHARE).slice(0, MOST_NAMED);
  const named = biggest.reduce((sum, { cost }) => sum + cost, 0);
  const rest = total - chats - Math.max(automation, named);
  return [
    ...biggest.map(({ routine, cost }) => ({
      kind: 'routine',
      bot: nameOfBot(routine.agentId),
      name: routine.name,
      share: cost / total,
    })),
    { kind: 'chats', share: chats / total },
    { kind: 'routines', share: Math.max(0, automation - named) / total },
    { kind: 'rest', share: Math.max(0, rest) / total },
  ].filter(({ share }) => share >= LEAST_SHOWN);
}

export async function state() {
  const since = now() - LOOK_BACK;
  const rows = usageSince(since);
  const total = sumOf(rows);
  const costs = liveRoutines()
    .map(routine => ({ routine, cost: costOf(routine, since) }))
    .sort((one, other) => other.cost - one.cost);
  const parts = partsOf(rows, costs);
  const canUseComputer = await BotComputer.available().catch(() => false);
  savings();
  const tips: (Tip | null)[] = costs.flatMap(({ routine, cost }) => [
    dailyTip(routine),
    lightTip(routine, total ? cost / total : 0, canUseComputer),
  ]);
  return { parts, tips: [...tips, ...bots().map(longTip)].filter(tip => tip !== null) };
}
