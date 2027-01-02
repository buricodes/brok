import { onDisk } from './disk.ts';
import { end, launch, type Launched } from './launch.ts';
import { runnable } from './programs.ts';
import { serverAt } from './servers.ts';
import { ON_DISK, type Awake, type Wanted } from './types.ts';
import { wait } from '../../../lib/wait.ts';

const REST_AFTER = Number(process.env.BROK_MODEL_REST_MS) || 10 * 60_000;
const LOOK_EVERY = 300;
const END_WITHIN = 15_000;
const CRASH_SHOWS_WITHIN = 1000;

let current: Launched | null = null;
let changing: Promise<unknown> = Promise.resolve();

const isUp = (id: string) => current?.id === id && !current.hasEnded;

async function hasEndedWithin(launched: Launched, ms: number) {
  const giveUpAt = Date.now() + ms;
  while (!launched.hasEnded && Date.now() < giveUpAt) await wait(LOOK_EVERY);
  return launched.hasEnded;
}

async function putToRest() {
  const resting = current;
  current = null;
  if (!resting) return;
  end(resting);
  await hasEndedWithin(resting, END_WITHIN);
}

async function start(id: string, signal: AbortSignal) {
  const model = onDisk(true).find(each => each.id === id);
  const chosen = model && runnable(model);
  if (!chosen)
    throw new Error(`${id} is no longer ready on this computer. Choose another model in Settings, Models.`);
  while (current?.answering && !current.hasEnded) {
    signal.throwIfAborted();
    await wait(LOOK_EVERY);
  }
  await putToRest();
  current = await launch(chosen, signal);
}

const stopped = (signal: AbortSignal) =>
  new Promise<never>((_, reject) => {
    if (signal.aborted) reject(signal.reason);
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });

function borrow(id: string, signal: AbortSignal) {
  const turn = changing.then(async () => {
    signal.throwIfAborted();
    if (!isUp(id)) await start(id, signal);
    signal.throwIfAborted();
    current!.answering++;
    return current!;
  });
  changing = turn.catch(() => {});
  return Promise.race([turn, stopped(signal)]);
}

function inServer({ id, source }: Wanted): Awake {
  const { base, name } = serverAt(source);
  return {
    base,
    model: id,
    key: '',
    release: () => {},
    explain: async () => `${name} stopped answering. Check that it is open and its server is on.`,
  };
}

export async function wake(wanted: Wanted): Promise<Awake> {
  if (wanted.source !== ON_DISK) return inServer(wanted);
  const { id, signal } = wanted;
  const launched = await borrow(id, signal);
  return {
    base: launched.base,
    model: launched.name,
    key: launched.key,
    release: () => {
      launched.answering--;
      launched.usedAt = Date.now();
    },
    explain: async () =>
      (await hasEndedWithin(launched, CRASH_SHOWS_WITHIN))
        ? `${id} stopped while answering. ${launched.lastWords.trim()}`.trim()
        : `${id} did not answer. Try again.`,
  };
}

export const isAwake = (id: string) => isUp(id);

export function rest() {
  if (current) end(current);
  current = null;
}

setInterval(
  () => {
    if (current && !current.answering && Date.now() - current.usedAt > REST_AFTER) rest();
  },
  Math.min(30_000, REST_AFTER),
).unref();
