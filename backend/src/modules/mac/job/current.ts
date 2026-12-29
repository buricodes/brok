import * as Approvals from '../../approvals/index.ts';
import { askHands } from '../hands.ts';
import type { Job } from './types.ts';

const STOP_WORDS = /^(stop|stop it|stop that|cancel|never ?mind|leave it|abort|that'?s enough)[.!]*$/i;
const SHOWN = 5;

let running: Job | null = null;
let passOn: (words: string) => void = () => {};

export const currentJob = () => running;
export const setCurrentJob = (job: Job | null) => {
  running = job;
};

export const onUnheard = (listener: (words: string) => void) => {
  passOn = listener;
};
export function passOnUnheard(allWords: string[]) {
  for (const words of allWords) passOn(words);
}

export const progress = () =>
  running && {
    botId: running.agentId,
    goal: running.goal,
    doing: running.pausing ? 'Waiting for you to pause' : running.doing,
    steps: running.steps.slice(-SHOWN),
    said: (running.sayings || []).slice(-SHOWN),
    id: running.id,
    stopped: running.stopped || '',
    app: running.screen.app || '',
    startedAt: running.startedAt,
    waiting: running.waiting,
  };

export function stop(agentId?: string | null, why = 'stop') {
  if (!running || (agentId && running.agentId !== agentId)) return false;
  if (!running.stopped) askHands('cancel').catch(() => {});
  running.stopped ||= why;
  running.abort.abort();
  Approvals.expireFor(running.agentId);
  return true;
}

export function steer(agentId: string, text: string) {
  if (!running || running.agentId !== agentId) return false;
  const words = text.replace(/^\[voice\]\s*/, '').trim();
  if (STOP_WORDS.test(words)) stop(agentId);
  else {
    running.steers.push(words);
    running.isToldMore = true;
  }
  return true;
}
