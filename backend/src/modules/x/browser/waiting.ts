import { IS_TEST } from '../links.ts';
import { wait } from '../../../lib/wait.ts';

export const pause = (ms: number) => wait(IS_TEST ? ms * 0.08 : ms);

export async function waitFor<Found>(
  check: () => Found | Promise<Found>,
  { ms, every = 400 }: { ms: number; every?: number },
) {
  const end = Date.now() + ms;
  do {
    const value = await check();
    if (value) return value;
    await wait(every);
  } while (Date.now() < end);
  return null;
}
