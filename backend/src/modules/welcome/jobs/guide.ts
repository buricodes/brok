import type { Guide, Hint, Job } from '../types.ts';
import { Stopped } from './stopped.ts';
import { waitForUser } from './waitForUser.ts';
import { wait } from '../../../lib/wait.ts';

interface Asking {
  index: number;
  keep: (value: string) => Promise<unknown>;
  extra?: Hint;
  step: (index: number) => void;
  checkStopped: () => void;
}
async function askUntilKept(job: Job, { index, keep, extra, step, checkStopped }: Asking) {
  step(index);
  for (;;) {
    const typed = await waitForUser(job, { extra });
    if (index + 1 < job.steps.length) job.at = index + 1;
    try {
      await keep(String(typed?.value ?? '').trim());
      checkStopped();
      return;
    } catch (error) {
      step(index);
      job.warn = (error as Error).message;
    }
  }
}

export function guideFor(job: Job, signal: AbortSignal, onStop: Guide['onStop']): Guide {
  const checkStopped = () => {
    if (signal.aborted) throw new Stopped();
  };
  const step = (index: number) => {
    checkStopped();
    Object.assign(job, { at: index, state: 'run', warn: '', extra: null, done: 0, total: 0 });
  };
  return {
    signal,
    onStop,
    step,
    steps: steps => {
      job.steps = steps;
    },
    warn: text => {
      job.warn = text;
    },
    after: text => {
      job.after = text;
    },
    progress: (done, total) => {
      checkStopped();
      Object.assign(job, { done, total });
    },
    rest: async ms => {
      await wait(ms);
      checkStopped();
    },
    you: wait => waitForUser(job, wait),
    saved: (index, keep, extra) => askUntilKept(job, { index, keep, extra, step, checkStopped }),
  };
}
