import type { Job, Typed, WaitForUser } from '../types.ts';
import { Stopped } from './stopped.ts';

const LOOK_EVERY = 1500;

function lookUntil(isDone: () => unknown, finish: () => void) {
  let isLooking = false;
  const timer = setInterval(async () => {
    if (isLooking) return;
    isLooking = true;
    try {
      if (await isDone()) finish();
    } catch {
    } finally {
      isLooking = false;
    }
  }, LOOK_EVERY);
  return () => clearInterval(timer);
}

export const waitForUser = (job: Job, { until, extra = null }: WaitForUser) =>
  new Promise<Typed | null>((resolve, reject) => {
    Object.assign(job, { state: 'you', extra });
    const finish = (typed: Typed | null, isStopped?: boolean) => {
      stopLooking();
      if (job.answer !== finish) return;
      job.answer = null;
      if (isStopped) {
        reject(new Stopped());
        return;
      }
      Object.assign(job, { state: 'run', warn: '', extra: null });
      resolve(typed);
    };
    const stopLooking = until ? lookUntil(until, () => finish(null)) : () => {};
    job.answer = finish;
  });
