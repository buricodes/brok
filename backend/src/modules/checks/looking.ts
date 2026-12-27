import type { Wish } from '../../../../shared/checks.ts';
import { lookOnly, lookFreely } from '../approvals/index.ts';
import * as BotComputer from '../computers/index.ts';
import * as Films from '../film/index.ts';
import * as Folders from '../folders/index.ts';
import type { Computer } from '../film/types.ts';
import { currentEngine } from './engine.ts';
import { checkPrompt } from './prompt.ts';
import { changeWish, checkOf, forgetChat } from './repository.ts';
import type { OpenCheck } from './types.ts';

interface Looking {
  check: OpenCheck;
  computer: Computer;
}
interface Result {
  wish?: unknown;
  works?: unknown;
  saw?: unknown;
}

const LONGEST_MS = 12 * 60_000;
const LONGEST_SAW = 200;
const HOLD_MS = 30_000;
const LOOK_MS = 15_000;
const STATES: Record<string, Wish['state']> = { yes: 'ok', no: 'missing', unsure: 'unsure' };

const looking = new Map<string, Looking>();

const chatOf = ({ rowId }: { rowId: string }) => `check:${rowId}`;
const isRunning = (checkerId: string, tid: string) => currentEngine().runningChat(checkerId) === tid;

function end(checkerId: string, tid: string) {
  if (isRunning(checkerId, tid)) currentEngine().interrupt(checkerId);
  else currentEngine().dropWaiting(checkerId, tid);
}

const run = (checkerId: string, prompt: string, tid: string) =>
  new Promise<void>(resolve => {
    let left = LONGEST_MS;
    let leftToStart = LONGEST_MS;
    const watching = setInterval(() => {
      if (isRunning(checkerId, tid)) left -= LOOK_MS;
      else leftToStart -= LOOK_MS;
      if (left <= 0 || leftToStart <= 0) end(checkerId, tid);
    }, LOOK_MS);
    const done = () => {
      clearInterval(watching);
      resolve();
    };
    currentEngine().runFresh(checkerId, prompt, done, tid);
  });

export async function lookAt(check: OpenCheck, checkerId: string, wishes: Wish[]) {
  const computer = await Films.computerFor(checkerId);
  const place = await Films.openPlace(computer, check.agentId, check.seen);
  if (checkOf(check)?.state !== 'checking') return void place.close();
  const tid = chatOf(check);
  const holding = setInterval(() => computer.hold(), HOLD_MS);
  looking.set(checkerId, { check, computer });
  lookOnly(checkerId, place.url, () => isRunning(checkerId, tid));
  try {
    await run(checkerId, checkPrompt(place.url, wishes, check.seen), tid);
  } finally {
    clearInterval(holding);
    looking.delete(checkerId);
    lookFreely(checkerId);
    forgetChat(tid);
    await Promise.resolve(place.close()).catch(() => {});
  }
}

export function endLooking(place: { rowId: string }) {
  for (const [checkerId, { check }] of looking)
    if (check.rowId === place.rowId) end(checkerId, chatOf(place));
}

export async function noteResult(checkerId: string, { wish, works, saw }: Result) {
  const job = looking.get(checkerId);
  if (!job || !isRunning(checkerId, chatOf(job.check)) || checkOf(job.check)?.state !== 'checking')
    throw new Error('There is nothing to check right now.');
  const index = Number(wish) - 1;
  const known = checkOf(job.check)?.wishes[index];
  const state = STATES[String(works)];
  if (!known || !state) throw new Error('Pass wish (its number from the list) and works: yes, no or unsure.');
  if (known.state !== 'open') return `Number ${index + 1} already has a result. Go on with the others.`;
  const taken = await BotComputer.picture(checkerId);
  const round = checkOf(job.check)?.round ?? 1;
  const picture = taken && Folders.keepPicture(`${job.check.rowId}-${index + 1}-${round}`, taken);
  changeWish(job.check, index, {
    state,
    saw: String(saw || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, LONGEST_SAW),
    ...(picture ? { picture } : {}),
  });
  return 'Noted.';
}
