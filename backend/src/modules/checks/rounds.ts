import type { Check, Wish } from '../../../../shared/checks.ts';
import { Control } from '../bots/index.ts';
import * as BotComputer from '../computers/index.ts';
import * as Tasks from '../tasks/index.ts';
import { pickChecker } from './checker.ts';
import { currentEngine } from './engine.ts';
import { endLooking, lookAt } from './looking.ts';
import { answers } from './answers.ts';
import { FIX_STARTS, leftOutPrompt, missingPrompt } from './prompt.ts';
import { changeCheck, checkOf, isLead, nameOf, rowAskedIn, wantsChecks, wordsOf } from './repository.ts';
import type { FinishedWork, OpenCheck, RowPlace } from './types.ts';
import { wishesIn } from './wishes.ts';

const MOST_ROUNDS = 3;
const TRY_AGAIN_MS = 5000;
const LONGEST_WAIT_MS = 10 * 60_000;
const NOT_RUNNING = 'The page is not running, so it could not be tried out.';
const NOBODY_FREE = 'No Bot was free to check it.';
const NOT_OPENED = 'It could not be opened for the check.';

const fixing = new Map<string, OpenCheck>();

const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
const isStill = (place: RowPlace, state: Check['state']) => checkOf(place)?.state === state;
const openOf = ({ url, file }: OpenCheck['seen']) =>
  file ? { path: String(file) } : { url: String(url ?? '') };

async function findChecker(check: OpenCheck) {
  for (const until = Date.now() + LONGEST_WAIT_MS; Date.now() < until; await wait(TRY_AGAIN_MS)) {
    if (!isStill(check, 'waiting')) return '';
    const checkerId = currentEngine().isFull() ? '' : pickChecker(check.agentId);
    if (checkerId) return checkerId;
  }
  return '';
}

function finishRound(check: OpenCheck) {
  const known = checkOf(check);
  if (!known || known.state !== 'checking') return;
  const wishes = known.wishes.map((wish): Wish =>
    wish.state === 'open' ? { ...wish, state: 'unsure' } : wish,
  );
  const isMissing = wishes.some(({ state }) => state === 'missing');
  const isFixing = isMissing && known.round < MOST_ROUNDS && !Control.blocked(check.agentId);
  if (!isFixing) return changeCheck(check, { wishes, state: 'done', isFixing: false });
  changeCheck(check, { wishes, state: 'missing', isFixing: true });
  fixing.set(check.agentId, check);
  currentEngine().sendUserMessage(check.agentId, missingPrompt(wishes));
}

async function checkRound(check: OpenCheck) {
  const checkerId = await findChecker(check);
  if (!isStill(check, 'waiting')) return;
  if (!checkerId) return changeCheck(check, { state: 'stopped', why: NOBODY_FREE });
  if (!(await answers(check.seen))) return changeCheck(check, { state: 'stopped', why: NOT_RUNNING });
  if (!isStill(check, 'waiting')) return;
  changeCheck(check, { state: 'checking', by: { id: checkerId, name: nameOf(checkerId) } });
  try {
    await lookAt(check, checkerId, checkOf(check)!.wishes);
    finishRound(check);
  } catch (problem) {
    console.log(`check stopped: ${(problem as Error).message}`);
    changeCheck(check, { state: 'stopped', why: NOT_OPENED });
  }
}

function checkAgain(check: OpenCheck, { worked, seen, isStopped }: FinishedWork) {
  const known = checkOf(check);
  if (known?.state !== 'missing') return;
  if (!worked || isStopped) return changeCheck(check, { state: 'done', isFixing: false });
  const wishes = known.wishes.map((wish): Wish =>
    wish.state === 'missing' ? { ...wish, state: 'open' } : wish,
  );
  changeCheck(check, { state: 'waiting', wishes, round: known.round + 1, isFixing: false });
  void checkRound({ ...check, seen: seen ?? check.seen });
}

const isWorthChecking = ({ agentId, worked, said, isHidden, isRoutine, isStopped, seen }: FinishedWork) =>
  worked &&
  !isStopped &&
  !isHidden &&
  !isRoutine &&
  !!seen &&
  !isLead(agentId) &&
  wantsChecks(agentId) &&
  !Tasks.question(said);

async function startCheck(work: FinishedWork) {
  const { agentId } = work;
  const row = rowAskedIn(agentId, work.asked);
  if (!row || row.body.check) return;
  const check: OpenCheck = { agentId, rowId: row.entryId, seen: work.seen! };
  if (!process.env.BROK_FILM_PORT && !(await BotComputer.couldStart().catch(() => false))) return;
  const wishes = await wishesIn(wordsOf(row));
  if (!wishes.length) return;
  const by = { id: agentId, name: nameOf(agentId) };
  changeCheck(check, { state: 'waiting', by, wishes, round: 1, open: openOf(check.seen) });
  await checkRound(check);
}

export async function workEnded(work: FinishedWork) {
  if (work.isHidden) return;
  const open = fixing.get(work.agentId);
  if (open && work.asked.includes(FIX_STARTS)) {
    fixing.delete(work.agentId);
    return checkAgain(open, work);
  }
  if (open) return;
  if (isWorthChecking(work)) await startCheck(work);
}

export function leaveOut(place: RowPlace) {
  const known = checkOf(place);
  if (!known) throw new Error('That check is not there any more.');
  const missing = known.wishes.filter(({ state }) => state === 'missing');
  if (!missing.length) return;
  const wishes = known.wishes.map((wish): Wish =>
    wish.state === 'missing' ? { ...wish, state: 'left' } : wish,
  );
  changeCheck(place, { wishes, state: 'done', isFixing: false });
  if (fixing.get(place.agentId)?.rowId !== place.rowId) return;
  fixing.delete(place.agentId);
  if (currentEngine().runningIds().includes(place.agentId))
    currentEngine().sendUserMessage(place.agentId, leftOutPrompt(missing.map(({ words }) => words)));
}

export function stopCheck(place: RowPlace) {
  changeCheck(place, { state: 'stopped', why: 'You stopped it.', isFixing: false });
  if (fixing.get(place.agentId)?.rowId === place.rowId) fixing.delete(place.agentId);
  endLooking(place);
}
