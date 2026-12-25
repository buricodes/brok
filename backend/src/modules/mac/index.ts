import * as Cards from './cards/tools.ts';
import { askHands } from './hands.ts';
import { currentJob } from './job/current.ts';
import * as MacJob from './job/tools.ts';

export * as AppleApps from './appleApps/index.ts';
export * as Coding from './coding.ts';
export * as Focus from './focus/index.ts';
export { cleanCard } from './cards/cleanCard.ts';
export { cardNote, cardState, putCard } from './cards/shownCard.ts';
export { onUnheard, progress, steer, stop } from './job/current.ts';
export { able } from './job/mind.ts';
export { warm } from './job/warm.ts';

export const TOOLS = [...Cards.TOOLS, ...MacJob.TOOLS];

const LEFT_OVER_JOB_ENDS_AFTER_MS = 3000;
setTimeout(() => {
  if (!currentJob()) askHands('end').catch(() => {});
}, LEFT_OVER_JOB_ENDS_AFTER_MS);
