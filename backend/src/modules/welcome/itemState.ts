import { guideOf, planId, worked } from './guides/index.ts';
import { jobOf } from './jobs/jobs.ts';
import type { Job, Plan, Step } from './types.ts';

const BY_HAND_ONLY = 'Docker needs your password to install here, so this one is yours to do.';

const wordsOf = (step: Step) => (typeof step === 'string' ? step : step.you || step);

function askOf({ state, steps, at }: Job) {
  const step = state === 'you' ? steps[at] : null;
  if (!step) return step;
  const { btn, key = '', text = '' } = typeof step === 'string' ? {} : step;
  return { btn, key, text };
}

const jobState = (job: Job) => ({
  state: job.state,
  at: job.at,
  warn: job.warn,
  error: job.error,
  done: job.done,
  total: job.total,
  extra: job.extra,
  ask: askOf(job),
});

const reasonAgainst = (plan: Plan, canRun: boolean) => (canRun ? '' : worked(plan.none) || BY_HAND_ONLY);

interface Readiness {
  wanted?: string;
  brain: string;
  how: string;
}

export function itemState(item: string, { wanted, brain, how }: Readiness) {
  const id = planId(item, wanted);
  const plan = guideOf(id)!;
  const running = jobOf(item);
  const job = running?.id === id ? running : null;
  const auto = worked(plan.auto);
  const isBrain = item === 'brain';
  const isReady = (!!how && (!isBrain || brain === id)) || job?.state === 'done';
  return {
    ready: isReady,
    any: !!how || isReady,
    how: isReady || !isBrain ? how : '',
    auto: (job?.steps || auto || []).map(wordsOf),
    hand: plan.hand,
    cmd: worked(plan.cmd) ?? '',
    note: worked(plan.note) ?? '',
    none: reasonAgainst(plan, !!auto),
    cannot: !auto && !!plan.none,
    key: plan.key || '',
    address: !!plan.address,
    job: job && job.state !== 'done' ? jobState(job) : null,
    after: job?.after || '',
  };
}
