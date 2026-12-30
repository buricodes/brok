import { now } from '../../../lib/store.ts';
import * as Models from '../../models/index.ts';
import { askHands } from '../hands.ts';
import { currentJob } from './current.ts';
import { DRIVER_TOOLS } from './driverTools.ts';
import { freshJob } from './lastJob.ts';
import { chooseMind, modelOf } from './mind.ts';
import { prepareLine } from './plan/spare.ts';
import { cachedInstructions } from './think.ts';

const STAYS_WARM_MS = 4 * 60_000;
const ANSWER_MS = 20_000;

let warmedAt = 0;

function wakeBrowser() {
  if (process.platform !== 'darwin' || currentJob()) return;
  askHands('wake', { lastApp: freshJob()?.app || '' }).catch(() => {});
}

export function warm() {
  wakeBrowser();
  const mind = chooseMind();
  if (mind?.isOnPlan && !currentJob()) {
    prepareLine(modelOf(mind)!);
    return true;
  }
  if (currentJob() || mind?.apiProvider !== 'anthropic' || now() - warmedAt < STAYS_WARM_MS) return false;
  warmedAt = now();
  const talk = {
    brain: mind,
    model: modelOf(mind),
    history: [{ role: 'user' as const, content: 'Ready?' }],
    signal: AbortSignal.timeout(ANSWER_MS),
    system: cachedInstructions(),
    request: { max_tokens: 1 },
    onText() {},
    onTextEnd() {},
  };
  Models.step(talk, DRIVER_TOOLS).catch(() => {
    warmedAt = 0;
  });
  return true;
}
