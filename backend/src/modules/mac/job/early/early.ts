import { controlNamedIn, shortCommandIn } from '../../../../../shared/shortCommands.ts';
import { db, now } from '../../../../lib/store.ts';
import { currentJob, stop } from '../current.ts';
import { chooseMind } from '../mind.ts';
import { runJob } from '../useMac.ts';
import { firstWish } from './firstWish.ts';
import { Hearing } from './hearing.ts';
import { isForTheMac } from './isForTheMac.ts';
import { LookAhead } from './lookAhead.ts';
import { knownPlaces } from './places.ts';

const SILENT_MS = 30_000;
const REPORT_KEPT_MS = 5 * 60_000;
const LONGEST_SAID = 2000;
const OTHER_WAYS = new Set(['runCommand', 'writeFile', 'editFile', 'startCodingSession', 'messageBot']);
const VOICE = /^\[voice\]\s*/;
const JOINS =
  '[Brok started this on their Mac while they were still speaking, and it is running now. Call use_mac once with their whole request: it joins the running job and brings back its report. Do not say that you are about to start. If they turned out not to want anything on their screen, or a command or file does it better in the background, do that instead: this then stops by itself.]';

interface Started {
  turn: string;
  agentId: string;
  hearing: Hearing;
  report: Promise<string>;
  endedAt: number;
  isJoined: boolean;
  isGuess: boolean;
}

let started: Started | null = null;
let ahead = new LookAhead('');
let stopGuess: (() => void) | null = null;
let lastTurn = { turn: '', name: '', heard: '', isOver: false };

function follow(turn: string, agentId: string, hearing: Hearing, job: Promise<string>) {
  const early: Started = {
    turn,
    agentId,
    hearing,
    report: Promise.resolve(''),
    endedAt: 0,
    isJoined: false,
    isGuess: false,
  };
  early.report = job
    .catch(error => `Not finished.\n\n${(error as Error).message}`)
    .finally(() => {
      early.endedAt = now();
    });
  started = early;
  return early;
}

function begin(turn: string, said: string, target = '') {
  const agentId = db.settings.mainAgentId;
  if (!agentId) return false;
  const hearing = new Hearing(said);
  const early = follow(turn, agentId, hearing, runJob(agentId, said, { hearing, target }));
  early.isGuess = !target;
  const { report } = early;
  void report.finally(() => clearInterval(watching));
  const watching = setInterval(() => {
    if (!hearing.isOver && Date.now() - hearing.lastHeardAt > SILENT_MS) drop(turn);
  }, SILENT_MS / 3);
  return true;
}

const canStart = () => !currentJob() && chooseMind()?.apiProvider === 'anthropic';

function lookAhead(turn: string, said: string) {
  if (ahead.turn !== turn) ahead = new LookAhead(turn);
  if (process.platform !== 'darwin' || !canStart()) return;
  if (shortCommandIn(said) || controlNamedIn(said)) return;
  ahead.hear(said, () => {
    if (lastTurn.turn === turn && !lastTurn.isOver && canStart()) begin(turn, lastTurn.heard);
  });
}

export function hear({ turn, said }: { turn?: unknown; said?: unknown }) {
  const [id, words] = [String(turn || ''), String(said || '').slice(0, LONGEST_SAID)];
  if (!id || !words) return false;
  if (started?.turn === id) {
    started.hearing.hear(words);
    return true;
  }
  const { turn: before, name, isOver } = lastTurn;
  if (before === id && isOver) return false;
  const wish = firstWish(words, knownPlaces());
  const isSure = !!wish && (wish.isFollowed || (before === id && name === wish.name));
  lastTurn = { turn: id, name: wish?.name || '', heard: words, isOver: false };
  if (!wish) lookAhead(id, words);
  if (!wish || !isSure || !canStart()) return false;
  return begin(id, words, wish.target);
}

export function drop(turn: unknown) {
  if (lastTurn.turn === turn) lastTurn.isOver = true;
  const early = started;
  if (!early || early.turn !== turn || early.hearing.isOver) return false;
  const { agentId, hearing } = early;
  started = null;
  const job = currentJob();
  if (job) job.isDropped = true;
  stop(agentId);
  hearing.finish('');
  return true;
}

export function heardWhole(agentId: string, said: string) {
  lastTurn.isOver = true;
  if (!started || started.agentId !== agentId || started.hearing.isOver) return '';
  started.hearing.finish(said.replace(VOICE, '').trim());
  return `\n\n${JOINS}`;
}

function letGo(early: Started) {
  if (early.isJoined || started !== early) return;
  started = null;
  if (early.endedAt) return;
  const job = currentJob();
  if (job) job.isDropped = true;
  stop(early.agentId);
}

const canGuess = (agentId: string, given: string) =>
  VOICE.test(given) && agentId === db.settings.mainAgentId && process.platform === 'darwin' && canStart();

export function whenAnswered() {
  const early = started;
  stopGuess = early?.isGuess ? () => letGo(early) : null;
  return stopGuess;
}

export function noteOtherWay(agentId: string, tool: string) {
  if (agentId === db.settings.mainAgentId && OTHER_WAYS.has(tool)) stopGuess?.();
}

export function guess(agentId: string, given: string) {
  if (!canGuess(agentId, given)) return null;
  const said = given.replace(VOICE, '').trim().slice(0, LONGEST_SAID);
  let early: Started | null = null;
  let isOver = false;
  void (ahead.answerFor(said) ?? isForTheMac(said)).then(isWanted => {
    if (!isWanted || isOver || currentJob()) return;
    const hearing = new Hearing(said);
    hearing.finish(said);
    early = follow('', agentId, hearing, runJob(agentId, said));
  });
  stopGuess = () => {
    isOver = true;
    if (early) letGo(early);
  };
  return stopGuess;
}

export function join(agentId: string, goal: string) {
  if (!started || started.agentId !== agentId || started.isJoined) return null;
  const { report, endedAt } = started;
  if (endedAt && now() - endedAt > REPORT_KEPT_MS) return null;
  started.isJoined = true;
  if (!endedAt) currentJob()?.steers.push(`(Brok passes on the whole request in its own words) ${goal}`);
  return report;
}
