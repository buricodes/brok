import { now } from '../../../lib/store.ts';
import type { CallTab } from './callTab.ts';
import { CONTROLS, FIELDS, isOver, isWaiting, refusalIn } from './callWords.ts';
import { addressOf } from './computer.ts';
import { CannotJoin, type Visit } from './types.ts';
import { changeVisit } from './visitNow.ts';

const LOOK_MS = 900;
const LOST_MS = 90_000;
const LONGEST_WAIT_MS = 15 * 60_000;

export const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function walkIn(tab: CallTab, name: string) {
  if (await tab.press(CONTROLS.clear)) return;
  if (await tab.press(CONTROLS.open)) return;
  await tab.fill(FIELDS.name, name);
  await tab.press(CONTROLS.join);
}

export async function goIn(tab: CallTab, visit: Visit, name: string, hold: () => void) {
  await tab.go(addressOf(visit.link));
  const startedAt = now();
  let seenAt = startedAt;
  while (!visit.isLeaving) {
    await wait(LOOK_MS);
    hold();
    const words = await tab.words().catch(() => '');
    const refusal = refusalIn(words);
    if (refusal) throw new CannotJoin(refusal);
    if (isOver(words)) throw new CannotJoin('The call was already over');
    if (now() - startedAt > LONGEST_WAIT_MS) throw new CannotJoin('Nobody let Brok in');
    if (isWaiting(words)) {
      seenAt = now();
      if (visit.state !== 'waiting') changeVisit({ state: 'waiting' });
      continue;
    }
    if (await tab.has(CONTROLS.leave).catch(() => false)) return true;
    if (now() - seenAt > LOST_MS) throw new CannotJoin('Brok did not find the way into this call');
    await walkIn(tab, name).catch(() => {});
  }
  return false;
}
