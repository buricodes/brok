import * as Config from '../../../config/config.ts';
import { hideInside } from '../../../lib/secrets/index.ts';
import { now } from '../../../lib/store.ts';
import type { Pointed, Step } from '../types.ts';
import { beginAct } from './beginAct.ts';
import { fenced } from './describeScreen.ts';
import { forgetOldScreens, resultOf } from './history.ts';
import { describeLastJob } from './lastJob.ts';
import { LiveSteps } from './liveSteps.ts';
import { runSteps } from './runSteps.ts';
import { showScreen } from './showScreen.ts';
import { noteResult, secondLook } from './stronger.ts';
import { describeStuck, isStuck, noteRepeats, stuckReport } from './stuck.ts';
import { think } from './think.ts';
import type { Block, DriverCall, Job, Message, Report } from './types.ts';
import { describeWay } from './ways.ts';

const MOST_ROUNDS = 40;
const LONGEST_MS = 10 * 60_000;
const LONGEST_RULES = 2000;
const CONNECTION_LOST = /terminated|fetch failed|other side closed|socket/i;
const CHANGES_SCREEN = new Set(['open', 'press', 'click', 'key', 'menu', 'show', 'place', 'quit']);

function describePointing(pointed?: Pointed | null) {
  if (!pointed || pointed.offLimits) return '';
  const { under, app, selected, selectedIn, document, documentIn } = pointed;
  const during = (pointed.during || []).map(
    item => `${item.role.toLowerCase()} "${item.label}" in ${item.app}`,
  );
  const lines = [
    during.length && `While speaking, the user's mouse rested on, in order:\n${during.join('\n')}`,
    !during.length && under?.label && `${under.role.toLowerCase()} "${under.label}" in ${app}`,
    selected && `Selected text in ${selectedIn}: ${selected}`,
    document && `File open in ${documentIn}: ${document}`,
  ].filter(Boolean);
  if (!lines.length) return '';
  return `\nWhen the user says this, that or here, they mean what they were pointing at:\n${fenced(lines.join('\n'))}`;
}

function describeAround(pointed?: Pointed | null) {
  const screens = (pointed?.screens || []).filter(({ app }) => app);
  if (screens.length < 2) return '';
  const shown = screens.map(
    ({ place, app, hasMouse }) => `${place}: ${app}${hasMouse ? ' (mouse here)' : ''}`,
  );
  const recent = (pointed?.recent || []).map(({ app, secondsAgo }) => `${app} ${secondsAgo} s ago`);
  const used = recent.length ? `\nUsed last: ${recent.join(', ')}` : '';
  return `\nWhat is on each of the user's screens:\n${fenced(shown.join('\n') + used)}\nThe list below shows only one of these apps, and it can be the wrong one. When they say "this app", "here" or name something, work out which app they mean from their words first, then from what they pointed at, the screen with the mouse and what they used last. If it is another one, open it by name before anything else.`;
}

function describeRules() {
  const rules = String(Config.get().macRules || '')
    .trim()
    .slice(0, LONGEST_RULES);
  if (!rules) return '';
  return `\nThe user's standing rules for using their Mac (follow them unless the goal says otherwise):\n${rules}`;
}

const describeOwnWindow = ({ ownWindow }: Job) =>
  ownWindow
    ? `\nYour own browser window from an earlier job is still open. To carry on there, start with open and the target "own window". Its page is called:\n${fenced(ownWindow)}`
    : '';

async function openFirst(job: Job) {
  if (!job.opensFirst) return;
  beginAct(job, `Opening ${job.opensFirst.replace(/^https?:\/\/(www\.)?/, '')}`);
  const { log } = await runSteps(job, [{ kind: 'open', target: job.opensFirst } as Step]);
  job.openedFirst = log.join('\n');
}

const EARLY =
  'The user is still speaking, and you start with what is already clear. Until they finish you can open, find, scroll, read and look, press controls that only open something (Compose, New, Search, Menu, Next), follow links on a page you opened, and type into an empty field or one that holds only your own words. Sending, saving, buying, deleting and everything else waits by itself until they are done, so write it only when their words already ask for it. Go as far as their words clearly reach: open the compose window as soon as they ask for an email, fill in the person once they have named them. The last few words may be half a thought, so type only what they have clearly finished saying, and correct your own words with replace when they go on. Never guess what comes next: with nothing left to do yet, give no steps.';

function describeGoal(job: Job) {
  if (!job.hearing) return `Goal from the user: ${job.goal}`;
  return `${EARLY}\nDone already: ${job.openedFirst || 'nothing'}\n${job.hearing.tell()}`;
}

async function openingMessage(job: Job): Promise<Message> {
  await openFirst(job);
  const hasOpened = !!job.opensFirst;
  const screen = await showScreen(job, { hasChanged: hasOpened, hasOpened });
  const text = `${describeGoal(job)}\nToday is ${new Date().toString()}.${describePointing(job.pointed)}${describeAround(job.pointed)}${describeRules()}${describeOwnWindow(job)}${describeLastJob()}${describeWay(job)}`;
  const blocks = hideInside([{ type: 'text', text }, ...screen]);
  const isAnthropic = job.mind.apiProvider === 'anthropic';
  return { role: 'user', content: isAnthropic ? blocks : blocks.map(block => block.text).join('\n\n') };
}

const isStillHearing = ({ hearing }: Job) => !!hearing && (!hearing.isOver || hearing.hasNews);
const isOutOfTime = (job: Job) => job.rounds >= MOST_ROUNDS || now() - job.startedAt > LONGEST_MS;
const outOfTime = (job: Job): Report => ({
  done: false,
  report: `Ran out of time after ${job.rounds} rounds. Last thing: ${job.doing}. ${job.steps.slice(-4).join('; ')}`,
});

async function lookAfter(job: Job, steps: Step[], wantsPicture: boolean) {
  const hasChanged = steps.some(step => CHANGES_SCREEN.has(step.kind));
  const hasOpened = steps.some(step => step.kind === 'open');
  const startedAt = now();
  const screen = await showScreen(job, { wantsPicture, hasChanged, hasOpened });
  job.lookMs += now() - startedAt;
  return screen;
}

async function carryOutCall(
  job: Job,
  history: Message[],
  call: DriverCall,
  live: LiveSteps | null,
): Promise<Report | null> {
  const given: Step[] = Array.isArray(call.args.steps) ? call.args.steps : [];
  const startedAt = now();
  if (!live) beginAct(job, call.args.doing);
  const { log, wantsPicture, hasFailed } = await (live ? live.finish(given) : runSteps(job, given));
  const steps = live ? live.steps : given;
  job.stepsMs += now() - startedAt;
  job.isIdle = !steps.length;
  if (job.stopped) return null;
  noteResult(job, hasFailed || isStuck(job));
  const report = reportAtOnce(job, call, steps, hasFailed);
  if (report) return report;
  const screen = await lookAfter(job, steps, wantsPicture);
  const picture = screen.some(({ type }) => type === 'image') ? job.shot : null;
  if (hasFailed) job.stuck = undefined;
  else noteRepeats(job, steps, picture);
  const stuck = stuckReport(job);
  if (stuck) return stuck;
  job.isToldMore = false;
  const said = job.steers.splice(0).map(words => `The user just said: ${words}`);
  const text = [steps.length ? log.join('\n') : 'No steps given.', describeStuck(job), ...said]
    .filter(Boolean)
    .join('\n');
  history.push(resultOf(job, call.id, [{ type: 'text', text }, ...screen], hasFailed));
  return null;
}

const ENDS_SURELY = new Set(['open', 'place', 'quit', 'find', 'scroll', 'point', 'draw', 'say', 'save']);

function reportAtOnce(job: Job, { args }: DriverCall, steps: Step[], hasFailed: boolean): Report | null {
  const report = String(args.endsWith || '').trim();
  const isSure = !!steps.length && steps.every(({ kind }) => ENDS_SURELY.has(kind));
  if (!report || !isSure || hasFailed || job.steers.length || isStillHearing(job)) return null;
  return { done: true, report };
}

async function hearMore({ hearing, abort, isIdle }: Job, history: Message[]) {
  if (!hearing || (hearing.isOver && !hearing.hasNews)) return;
  if (isIdle) await hearing.waitForNews(abort.signal);
  if (hearing.hasNews && !abort.signal.aborted)
    history.push({ role: 'user', content: [{ type: 'text', text: hearing.tell() }] });
}

async function goOnAfterCut(job: Job, history: Message[], live: LiveSteps, error: Error) {
  const { log, wantsPicture } = await live.settle();
  if (job.stopped || !live.hasStarted || !CONNECTION_LOST.test(error.message)) throw error;
  job.rounds++;
  const screen = await lookAfter(job, live.steps, wantsPicture);
  const text = `The connection dropped in the middle of your answer. Done before that:\n${log.join('\n')}`;
  const content: Block[] = [{ type: 'text', text }, ...screen];
  history.push({ role: 'user', content });
}

async function thinkAndAct(job: Job, history: Message[]) {
  const live = new LiveSteps(job);
  try {
    const answer: { text: string; calls: DriverCall[] } = await think(job, history, live);
    if (live.hasStarted) job.aheadMs += now() - live.startedAt;
    return { ...answer, live };
  } catch (error) {
    await goOnAfterCut(job, history, live, error as Error);
    return null;
  }
}

function finishCall(job: Job, history: Message[], call: DriverCall): Report | null {
  const report = { done: !!call.args.done, report: String(call.args.report || '') };
  const lookAgain = secondLook(job, report);
  if (!lookAgain) return report;
  history.push(resultOf(job, call.id, [{ type: 'text', text: lookAgain }], false));
  return null;
}

export async function drive(job: Job): Promise<Report | null> {
  const history = [await openingMessage(job)];
  let isFirst = true;
  while (!job.stopped) {
    if (isOutOfTime(job)) return outOfTime(job);
    if (!isFirst) await hearMore(job, history);
    isFirst = false;
    if (job.stopped) break;
    const answer = await thinkAndAct(job, history);
    if (!answer) continue;
    const { text, calls, live } = answer;
    if (!calls.length && !isStillHearing(job)) return { done: true, report: text };
    for (const [position, call] of calls.entries()) {
      if (call.name === 'finish' && !job.steers.length && !isStillHearing(job)) {
        const report = finishCall(job, history, call);
        if (report) return report;
        continue;
      }
      if (call.name === 'finish') call.args.steps = [];
      const ended = await carryOutCall(job, history, call, position === 0 && live.hasStarted ? live : null);
      if (ended) return ended;
      if (job.stopped) break;
    }
    forgetOldScreens(history);
  }
  return null;
}
