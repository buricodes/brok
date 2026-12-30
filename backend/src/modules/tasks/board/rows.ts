import * as Brain from '../../memory/index.ts';
import type { Routine } from '../../routines/types.ts';
import { botName } from '../repository.ts';
import { isBusy, isRunning, taskOf } from '../running.ts';
import { addStep, isQuiet } from '../trail.ts';
import { clean } from '../wording.ts';
import type { BoardTask, Need, Pending, PlanStep, Task, TrailStep } from '../types.ts';

const WHY_HELD: Record<string, string> = {
  stopped: 'Stopped. It carries on when you say so',
  restart: 'Brok restarted while this was going',
  paused: 'This Bot is paused',
  limit: 'This Bot reached its spending limit',
  reopened: 'Opened again. It carries on when you say so',
};
const TRY_AGAIN = { t: 'Try again', act: 'carry', main: true };

const capitalised = (word: string) => (word ? word[0]!.toUpperCase() + word.slice(1) : '');

function currentStep({ plan = [], trail = [] }: { plan?: PlanStep[]; trail?: TrailStep[] }) {
  const planned = plan.find(({ s }) => s === 'now');
  const last = trail.at(-1);
  const words = planned ? planned.v || planned.t : last?.w || 'thinking';
  const [, verb, rest = ''] = /^([^ ]+) ([^]*)$/.exec(words) || [words, words];
  return { verb: capitalised(verb!), rest, kind: last?.k || 'think' };
}

function stateOf({ status, state }: Task, isAsking: boolean, isOn: boolean) {
  if (status === 'done') return 'done';
  if (isAsking) return 'need';
  return state === 'work' && !isOn ? 'held' : state || 'open';
}

function whatComesAfter(agentId: string, task: Task, state: string) {
  const name = botName(agentId);
  const current = taskOf(agentId);
  if (task.picking) return 'Brok is choosing who does this';
  if (state === 'held') return WHY_HELD[task.why!] || 'It carries on when you say so';
  if (state === 'open') return task.startedAt ? `${name} comes back to this` : 'Not started yet';
  if (current && current.id !== task.id) return `${name} starts this after “${current.name}”`;
  return isBusy(agentId) ? `${name} starts this after the current job` : 'Starts in a moment';
}

export const isAsking = (task: Task, need: Need | null) =>
  !!need && task.status !== 'done' && task.state === 'work';

function optionsOf(task: Task, need: Need | null) {
  if (need) return need.opts;
  return task.why === 'failed' ? [TRY_AGAIN] : [];
}

export function taskRow(agentId: string, task: Task, need: Need | null): BoardTask {
  const state = stateOf(task, isAsking(task, need), isRunning(agentId, task));
  return {
    id: task.id,
    agentId,
    name: task.name,
    brief: clean(task.description) === task.name ? '' : task.description || '',
    state,
    ask: need ? need.ask : task.ask || '',
    askKind: need?.kind || (task.state === 'need' ? (task.why ?? '') : ''),
    pid: need?.pid,
    opts: optionsOf(task, need),
    plan: task.plan || [],
    trail: task.trail || [],
    log: task.log || [],
    files: (task.files || []).map(({ path, name }) => ({ path, name })),
    step: currentStep(task),
    startedAt: task.startedAt,
    createdAt: task.createdAt,
    doneAt: task.doneAt,
    result: task.result || '',
    ticked: !!task.ticked,
    from: task.from || '',
    picking: !!task.picking,
    order: task.order ?? task.createdAt,
    note: task.unreadPreview || '',
    after: whatComesAfter(agentId, task, state),
  };
}

const LIVE = { live: true, plan: [], log: [], files: [], result: '', after: '', from: '' };

function trailSince(agentId: string, startedAt: number) {
  const trail: TrailStep[] = [];
  for (const { botId, at, name, kind, summary } of Brain.live(0, []).steps)
    if (botId === agentId && at >= startedAt && !isQuiet(name)) addStep(trail, kind, summary, at);
  return trail;
}

export function routineRow({ id, agentId, name }: Routine, startedAt: number, need: Need | null): BoardTask {
  const trail = trailSince(agentId, startedAt);
  return {
    ...LIVE,
    id: `run:${id}`,
    agentId,
    name,
    brief: 'A routine that runs by itself.',
    state: need ? 'need' : 'work',
    ask: need?.ask || '',
    askKind: need?.kind || '',
    pid: need?.pid,
    opts: need?.opts || [],
    trail,
    step: currentStep({ trail }),
    startedAt,
    order: startedAt,
  };
}

export const questionRow = ({ id, botId, ts }: Pending, need: Need): BoardTask => ({
  ...LIVE,
  id: `ask:${id}`,
  agentId: botId,
  name: `${botName(botId)} needs you`,
  brief: '',
  state: 'need',
  ask: need.ask,
  askKind: need.kind,
  pid: need.pid,
  opts: need.opts,
  trail: [],
  step: currentStep({}),
  startedAt: ts,
  order: ts,
});
