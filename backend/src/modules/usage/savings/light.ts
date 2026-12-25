import { now } from '../../../lib/store.ts';
import { Lighter, MORNING } from '../../routines/index.ts';
import type { Routine, RoutineRun } from '../../routines/types.ts';
import { DAY } from '../days.ts';
import type { LightTip } from '../types.ts';
import { chatOf } from './repository.ts';

export const LEAST_SHARE = 0.08;
const KEPT_FOR = 14 * DAY;
const RUNS_COMPARED = 5;
const LEAST_USUAL_RUNS = 3;
const LEAST_WEB_STEPS = 8;
const WEB = /^browser|^(webFetch|readWebPage|fetchPage|WebFetch)$/;
const CRON = /^[\d*,/-]+( [\d*,/-]+){4}$/;

function webSteps({ agentId, runs }: Routine) {
  const usual = runs
    .filter(run => run.status === 'completed' && !run.light && run.finishedAt)
    .slice(-RUNS_COMPARED);
  if (!usual.length) return 0;
  const moments = chatOf(agentId)
    .filter(({ body }) => body.kind === 'tool-call' && WEB.test(body.name!))
    .map(({ body }) => body.timestampMs);
  const stepsIn = (run: RoutineRun) =>
    moments.filter(moment => moment >= run.startedAt && moment <= run.finishedAt!).length;
  return Math.round(usual.reduce((sum, run) => sum + stepsIn(run), 0) / usual.length);
}

const isSettled = ({ lighter }: Routine) =>
  lighter?.status === 'left' || (lighter?.status === 'on' && now() - lighter.since! > KEPT_FOR);

export function lightTip(routine: Routine, share: number, canUseComputer: boolean): LightTip | null {
  const { id, agentId, name, schedule, lighter } = routine;
  const base = { id, bot: agentId, name, kind: 'light' } as const;
  if (lighter) {
    if (isSettled(routine)) return null;
    const normal = lighter.normal || Lighter.normalOf(routine);
    return { ...base, share, ...lighter, normal, script: undefined };
  }
  const isRegular = CRON.test(schedule) || schedule === MORNING;
  if (!canUseComputer || !routine.isEnabled || !isRegular || share < LEAST_SHARE) return null;
  const normal = Lighter.normalOf(routine);
  const steps = webSteps(routine);
  if (!normal || normal.runs < LEAST_USUAL_RUNS || steps < LEAST_WEB_STEPS) return null;
  return { ...base, status: 'ask', share, steps, normal };
}
