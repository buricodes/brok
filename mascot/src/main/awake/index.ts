import { powerMonitor, powerSaveBlocker } from 'electron';
import { askBrok, BROK } from '../brok/index.ts';
import { isOn } from '../prefs/index.ts';
import { shouldStayAwake, workSchema } from './reason.ts';

const LOOK_EVERY_MS = 20_000;
const ANSWER_MS = 10_000;
const MISSES_ALLOWED = 3;

let blocker: number | null = null;
let misses = 0;

function hold() {
  blocker ??= powerSaveBlocker.start('prevent-app-suspension');
}

export function letSleep() {
  if (blocker !== null) powerSaveBlocker.stop(blocker);
  blocker = null;
}

async function readWork() {
  const answer = await askBrok(`${BROK}/brok/notch`, { signal: AbortSignal.timeout(ANSWER_MS) });
  return workSchema.parse(await answer.json());
}

export async function lookAtWork() {
  if (!isOn('stayAwake')) return letSleep();
  try {
    const work = await readWork();
    misses = 0;
    if (isOn('stayAwake') && shouldStayAwake(work, powerMonitor.isOnBatteryPower())) hold();
    else letSleep();
  } catch {
    misses += 1;
    if (misses >= MISSES_ALLOWED) letSleep();
  }
}

export const stayAwakeForWork = () => setInterval(lookAtWork, LOOK_EVERY_MS);
