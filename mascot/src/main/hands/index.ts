import { systemPreferences } from 'electron';
import { readAs } from '../lib/read.ts';
import { wait } from '../lib/wait.ts';
import { createAsk, createAskLater } from '../native/ask.ts';
import { act } from './act.ts';
import { Job } from './job.ts';
import { live, pointed } from './live.ts';
import * as Asked from './schema.ts';
import { see } from './see.ts';
import { shot } from './shot.ts';
import { teach } from './teach.ts';
import type { HandsNeeds, Showing, Tools } from './types.ts';

const JOB_IDLE_MS = 5 * 60_000;
const IDLE_CHECK_MS = 30_000;
const OK = { ok: true };

type Operation = (given: unknown) => unknown;

const jobOperations = ({ askNow, job }: Tools): Record<string, Operation> => ({
  begin(given) {
    if (!systemPreferences.isTrustedAccessibilityClient(false)) return { error: 'accessibility' };
    job.begin(readAs(Asked.beginSchema, given).speed);
    return OK;
  },
  async end() {
    await job.end();
    return OK;
  },
  cancel() {
    if (job.on) job.cancelled = true;
    return OK;
  },
  quiet: given => job.quiet(readAs(Asked.quietSchema, given)),
  handBack: () => job.handBack(),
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
  const { after } = tools.job.pace;
  if (after && !result?.error) await wait(after);
  return result;
}

export function createHands({ brokkit, panelRect, pointing = () => null, ...needs }: HandsNeeds) {
  const ask = createAskLater(brokkit);
  const askNow = createAsk(brokkit);
  const job = new Job({ ...needs, ask, askNow });
  const tools: Tools = { ask, askNow, job, panelRect };
  const operations: Record<string, Operation> = {
    ...jobOperations(tools),
    ...showOperations(needs),
    see: given => see(tools, readAs(Asked.seeSchema, given)),
    shot: () => shot(tools),
    live: given => live(tools, readAs(Asked.liveSchema, given)),
    pointed: () => pointed(tools, pointing),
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
