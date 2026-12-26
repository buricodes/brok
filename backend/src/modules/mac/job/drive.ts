import * as Config from '../../../config/config.ts';
import { now } from '../../../lib/store.ts';
import * as Brain from '../../memory/index.ts';
import type { Pointed, Step } from '../types.ts';
import { fenced } from './describeScreen.ts';
import { forgetOldScreens, resultOf } from './history.ts';
import { runSteps } from './runSteps.ts';
import { showScreen } from './showScreen.ts';
import { noteResult, secondLook } from './stronger.ts';
import { think } from './think.ts';
import type { DriverCall, Job, Message, Report } from './types.ts';

const MOST_ROUNDS = 40;
const LONGEST_MS = 10 * 60_000;
const LONGEST_RULES = 2000;
const LONGEST_DOING = 60;
const CHANGES_SCREEN = new Set(['open', 'press', 'click', 'key', 'menu', 'show']);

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

function describeRules() {
  const rules = String(Config.get().macRules || '')
    .trim()
    .slice(0, LONGEST_RULES);
  if (!rules) return '';
  return `\nThe user's standing rules for using their Mac (follow them unless the goal says otherwise):\n${rules}`;
}

async function openingMessage(job: Job): Promise<Message> {
  const screen = await showScreen(job);
  const text = `Goal from the user: ${job.goal}\nToday is ${new Date().toString()}.${describePointing(job.pointed)}${describeRules()}`;
  const blocks = [{ type: 'text', text }, ...screen];
  const isAnthropic = job.mind.apiProvider === 'anthropic';
  return { role: 'user', content: isAnthropic ? blocks : blocks.map(block => block.text).join('\n\n') };
}

const isOutOfTime = (job: Job) => job.rounds >= MOST_ROUNDS || now() - job.startedAt > LONGEST_MS;
const outOfTime = (job: Job): Report => ({
  done: false,
  report: `Ran out of time after ${job.rounds} rounds. Last thing: ${job.doing}. ${job.steps.slice(-4).join('; ')}`,
});

async function carryOutCall(job: Job, history: Message[], call: DriverCall) {
  const steps: Step[] = Array.isArray(call.args.steps) ? call.args.steps : [];
  job.doing = String(call.args.doing || job.doing).slice(0, LONGEST_DOING);
  job.steps.push(job.doing);
  Brain.step(job.agentId, 'useMac', job.doing);
  const { log, wantsPicture, hasFailed } = await runSteps(job, steps);
  if (job.stopped) return;
  noteResult(job, hasFailed);
  const hasChanged = steps.some(step => CHANGES_SCREEN.has(step.kind));
  const screen = await showScreen(job, { wantsPicture, hasChanged });
  const said = job.steers.splice(0).map(words => `The user just said: ${words}`);
  const text = [steps.length ? log.join('\n') : 'No steps given.', ...said].join('\n');
  history.push(resultOf(job, call.id, [{ type: 'text', text }, ...screen], hasFailed));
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
  while (!job.stopped) {
    if (isOutOfTime(job)) return outOfTime(job);
    const { text, calls }: { text: string; calls: DriverCall[] } = await think(job, history);
    if (!calls.length) return { done: true, report: text };
    for (const call of calls) {
      if (call.name === 'finish' && !job.steers.length) {
        const report = finishCall(job, history, call);
        if (report) return report;
        continue;
      }
      if (call.name === 'finish') call.args.steps = [];
      await carryOutCall(job, history, call);
      if (job.stopped) break;
    }
    forgetOldScreens(history);
  }
  return null;
}
