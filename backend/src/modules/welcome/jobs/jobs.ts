import { guideOf, ITEMS, planId, worked } from '../guides/index.ts';
import type { Job, SetupInput, Step } from '../types.ts';
import { guideFor } from './guide.ts';
import { Stopped } from './stopped.ts';

const jobs = new Map<string, Job>();

export const jobOf = (item: string) => jobs.get(item);
export function openJob(item: string) {
  const job = jobs.get(item);
  if (!job) throw new Error('That step is no longer running. Start it again.');
  return job;
}
export const stopJob = (item: string) => void jobs.get(item)?.stop();

function undoAll(undos: (() => void)[]) {
  for (const undo of undos.splice(0))
    try {
      undo();
    } catch {}
}

function newJob(item: string, id: string, steps: Step[]) {
  const stopper = new AbortController();
  const undos: (() => void)[] = [];
  const job: Job = {
    id,
    steps,
    at: 0,
    state: 'run',
    warn: '',
    after: '',
    error: '',
    extra: null,
    done: 0,
    total: 0,
    answer: null,
    stop() {
      stopper.abort();
      undoAll(undos);
      job.answer?.(null, true);
      if (jobs.get(item) === job) jobs.delete(item);
    },
  };
  return { job, signal: stopper.signal, onStop: (undo: () => void) => void undos.push(undo) };
}

export function start(item: string, input: SetupInput) {
  const id = planId(item, input.brain);
  const plan = guideOf(id);
  if (!plan || !ITEMS.includes(item)) throw new Error('Unknown step');
  const steps = worked(plan.auto);
  if (!steps || !steps.length)
    throw new Error(worked(plan.none) || 'Brok cannot do this one here. Choose “I will do it”.');
  stopJob(item);
  const { job, signal, onStop } = newJob(item, id, steps);
  jobs.set(item, job);
  Promise.resolve()
    .then(() => plan.run!(guideFor(job, signal, onStop), input))
    .then(
      () => {
        job.state = 'done';
        job.at = job.steps.length;
      },
      error => {
        if (error instanceof Stopped || signal.aborted) return;
        job.state = 'error';
        job.error = error.message || 'That did not work. Try again.';
      },
    );
  return { ok: true };
}
