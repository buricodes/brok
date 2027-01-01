import { systemPreferences } from 'electron';
import { readAs } from '../lib/read.ts';
import { wait } from '../lib/wait.ts';
import { createAsk, createAskLater } from '../native/ask.ts';
import { act } from './act.ts';
import { canHaveOwnWindow } from './browsers.ts';
import { Job } from './job.ts';
import { live, pointed } from './live.ts';
import { OwnWindow } from './ownWindow.ts';
import * as Asked from './schema.ts';
import { see } from './see.ts';
import { shot } from './shot.ts';
import { startingPoint } from './startingPoint.ts';
import { teach } from './teach.ts';
import { wholePage } from './wholePage.ts';
import type { HandsNeeds, Showing, Tools } from './types.ts';

const JOB_IDLE_MS = 5 * 60_000;
const IDLE_CHECK_MS = 30_000;
const OK = { ok: true };

type Operation = (given: unknown) => unknown;

const jobOperations = (
  { ask, askNow, job, ownWindow }: Tools,
  selfIds: ReadonlySet<string>,
): Record<string, Operation> => ({
  async begin(given) {
    if (!systemPreferences.isTrustedAccessibilityClient(false)) return { error: 'accessibility' };
    const { speed, goal, lastApp, isFollowUp } = readAs(Asked.beginSchema, given);
    job.begin(speed, startingPoint(askNow, { words: goal, lastApp, isFollowUp }, selfIds));
    const title = await ownWindow.title();
    await ownWindow.startIn(job.start);
    return { ...OK, ownWindow: title, ownWindowApp: title ? ownWindow.appName : '' };
  },
  async wake(given) {
    const { lastApp } = readAs(Asked.wakeSchema, given);
    const app = askNow('running').find(({ name }) => name === lastApp) || job.appInFront();
    if (!job.on && app && canHaveOwnWindow(app.bundleId)) await job.wakeful.wake(app);
    return OK;
  },
  async end(given) {
    await job.end(readAs(Asked.endSchema, given).done);
    return OK;
  },
  cancel() {
    if (job.on) job.cancelled = true;
    return OK;
  },
  waiting(given) {
    job.pointer.feel(readAs(Asked.waitingSchema, given).on ? 'ask' : 'think');
    return OK;
  },
  quiet: given => job.quiet(readAs(Asked.quietSchema, given)),
  handBack: () => job.handBack(),
  async bring() {
    if (!job.on || !job.app) return { error: 'Brok is no longer working there.' };
    await ask('activate', { pid: job.app.pid });
    return OK;
  },
  touched: () => ({ stopped: job.interruption() }),
  settle: () => askNow('touched', { reset: true }),
});

const showOperations = ({ mark, card }: Pick<Showing, 'mark' | 'card'>): Record<string, Operation> => ({
  draw(given) {
    const { marks, replace } = readAs(Asked.drawSchema, given);
    mark({ add: marks, replace });
    return OK;
  },
  card(given) {
    const asked = readAs(Asked.cardSchema, given);
    if (!asked.card?.title) return { error: 'No card.' };
    card(asked.card);
    return OK;
  },
});

async function actAtPace(tools: Tools, given: unknown) {
  const result = await act(tools, given);
  tools.job.pointer.feel('think');
  const { after } = tools.job.pace;
  if (after && !result?.error) await wait(after);
  return result;
}

export function createHands({
  brokkit,
  panelRect,
  pointing = () => null,
  recent = () => [],
  ...needs
}: HandsNeeds) {
  const ask = createAskLater(brokkit);
  const askNow = createAsk(brokkit);
  const job = new Job({ ...needs, panelRect, ask, askNow });
  const ownWindow = new OwnWindow({ ask, askNow, job });
  const tools: Tools = { ask, askNow, job, ownWindow, panelRect };
  const operations: Record<string, Operation> = {
    ...jobOperations(tools, needs.selfIds),
    ...showOperations(needs),
    see: given => see(tools, readAs(Asked.seeSchema, given)),
    page: () => wholePage(tools),
    shot: given => shot(tools, readAs(Asked.shotSchema, given).region),
    live: given => live(tools, readAs(Asked.liveSchema, given)),
    pointed: () => pointed(tools, { pointing, recent, selfIds: needs.selfIds }),
    teach: given => teach(tools, needs.mark, readAs(Asked.teachSchema, given)),
    act: given => actAtPace(tools, given),
  };
  setInterval(() => {
    if (job.on && Date.now() - job.lastCall > JOB_IDLE_MS) job.end().catch(() => {});
  }, IDLE_CHECK_MS);
  return {
    isWorking: () => job.interruption() !== 'ended',
    async run(name: string, given?: unknown): Promise<unknown> {
      job.lastCall = Date.now();
      const operation = Object.hasOwn(operations, name) ? operations[name] : undefined;
      return operation ? operation(given || {}) : { error: 'Unknown operation.' };
    },
  };
}

export type Hands = ReturnType<typeof createHands>;
export { keepClipboard } from './clipboard.ts';
export { OFF_LIMITS } from './limits.ts';
export type { Marking, PointedItem, Pointer } from './types.ts';
