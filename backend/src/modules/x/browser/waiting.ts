import { IS_TEST } from '../links.ts';

const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
export const pause = (ms: number) => sleep(IS_TEST ? ms * 0.08 : ms);

export async function waitFor<Found>(
  check: () => Found | Promise<Found>,
  { ms, every = 400 }: { ms: number; every?: number },
) {
  const end = Date.now() + ms;
  do {
    const value = await check();
    if (value) return value;
    await sleep(every);
  } while (Date.now() < end);
  return null;
}
