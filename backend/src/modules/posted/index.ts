import * as Transcript from '../../lib/transcript.ts';
import { askWhenFull } from './space.ts';
import { markWorking, restAfterRestart } from './teamWork.ts';

export { keepNewsLength, learn, promptNote } from './news.ts';
export { askWhenFull, clearSpace, isNearlyFull } from './space.ts';
export { askTeamWork } from './teamWork.ts';
export { TOOLS } from './tools.ts';

const FIRST_LOOK_MS = 5 * 60_000;
const LOOK_AGAIN_MS = 6 * 3_600_000;

const lookAtSpace = () => void askWhenFull().catch(() => {});

setTimeout(lookAtSpace, FIRST_LOOK_MS).unref();
setInterval(lookAtSpace, LOOK_AGAIN_MS).unref();
setImmediate(restAfterRestart);
Transcript.onLive(markWorking);
