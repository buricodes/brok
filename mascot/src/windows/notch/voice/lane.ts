import { wait } from '@/lib/wait.ts';
import { notch } from '../state/NotchStore.ts';
import { isMeetingLive } from '../state/viewOf.ts';
import { talk } from '../conversation/talk.ts';

type LaneKind = 'alert' | 'mac' | 'pop' | 'reply';
interface Waiting {
  job: () => Promise<unknown>;
  kind: LaneKind;
  isPolite: boolean;
  finish: () => void;
}
const LOOK_EVERY_MS = 250;
const MOST_ALERTS = 3;

const lane: Waiting[] = [];
let isRunning = false;

function isReady({ isPolite, kind }: Waiting) {
  const { state } = notch;
  if (state.isRecording || state.phase === 'listening') return false;
  if (!isPolite) return true;
  if (isMeetingLive(state) && kind !== 'pop') return false;
  if (state.news.mac) return true;
  const isTalking = state.isConversation || talk.awaitsReply || talk.queue.length > 0;
  return !isTalking && state.phase === 'idle';
}

async function run() {
  if (isRunning) return;
  isRunning = true;
  while (lane.length) {
    const next = lane.find(isReady);
    if (!next) {
      await wait(LOOK_EVERY_MS);
      continue;
    }
    lane.splice(lane.indexOf(next), 1);
    await next.job().catch(() => undefined);
    next.finish();
  }
  isRunning = false;
}

function add(waiting: Omit<Waiting, 'finish'>, place: number) {
  return new Promise<void>(finish => {
    lane.splice(place, 0, { ...waiting, finish });
    void run();
  });
}

export function speakFirst(job: Waiting['job']) {
  const firstPolite = lane.findIndex(({ isPolite }) => isPolite);
  return add({ job, kind: 'reply', isPolite: false }, firstPolite < 0 ? lane.length : firstPolite);
}
export const speakPolitely = (kind: LaneKind, job: Waiting['job']) =>
  add({ job, kind, isPolite: true }, lane.length);

export function dropOldAlerts() {
  const alerts = lane.filter(({ kind }) => kind === 'alert');
  for (const old of alerts.slice(0, -MOST_ALERTS)) {
    lane.splice(lane.indexOf(old), 1);
    old.finish();
  }
}
