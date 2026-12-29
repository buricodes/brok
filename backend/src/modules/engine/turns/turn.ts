import * as Config from '../../../config/config.ts';
import { db } from '../../../lib/store.ts';
import * as Transcript from '../../../lib/transcript.ts';
import type { Agent } from '../../../types/data.ts';
import * as Approvals from '../../approvals/index.ts';
import { Control } from '../../bots/index.ts';
import * as BotComputer from '../../computers/index.ts';
import * as Checks from '../../checks/index.ts';
import * as Folders from '../../folders/index.ts';
import * as Inbox from '../../inbox/index.ts';
import { Focus } from '../../mac/index.ts';
import * as MacControl from '../../mac/index.ts';
import * as Models from '../../models/index.ts';
import type { Resolved } from '../../models/types.ts';
import * as Jobs from '../../tasks/index.ts';
import * as Mcp from '../../tools/index.ts';
import { failAlert, sayStandIn } from '../alerts.ts';
import { withRoutineNotes } from '../carryOver.ts';
import { startClaude } from '../claude/start.ts';
import * as Handover from '../handover.ts';
import { running } from '../running.ts';
import type { ApiTurn, ClaudeTurn, Engine, Job, WhenDone } from '../types.ts';
import { clearWaiting } from '../waiting.ts';
import { runApiTurn } from './apiTurn.ts';
import { startHandover } from './handingOver.ts';
import { cancelTidying, tidyWhenQuiet } from './tidying.ts';
import * as WaitingTurns from './waitingTurns.ts';

interface Asked {
  agent: Agent;
  text: string;
  done: WhenDone[];
  fresh: boolean;
  tid: string | null;
}
interface Ready {
  hasComputer: boolean;
  onScreen: string;
  brain: Resolved | { error: string };
}

export const REFLECTION = '[Brok reflection]';
const BY_VOICE = /^\[voice\]/;
const isLead = (agentId: string) => db.settings.mainAgentId === agentId;

function runNextWaiting() {
  while (running.size < Config.maxParallel()) {
    const job = WaitingTurns.takeNext(agentId => running.has(agentId));
    if (!job) return;
    runTurn(job.agentId, job.text, job.done, job.fresh, job.tid);
  }
}

async function endWork(agentId: string, state: Job, hasWorked: boolean, said?: string) {
  const worked = hasWorked && !state.failed;
  const isHidden = !!state.quiet || !!state.tid;
  const isRoutine = Mcp.routineRuns.has(agentId);
  const shown = await Folders.finishJob(agentId, { worked, isHidden });
  await Checks.workEnded({
    agentId,
    asked: state.asked || '',
    said,
    worked,
    isHidden,
    isRoutine,
    isStopped: !!state.isStopped,
    seen: shown?.seen,
  });
}

function finish(agentId: string, state: Job, worked: boolean, said?: string) {
  running.delete(agentId);
  endWork(agentId, state, worked, said).catch((problem: Error) =>
    console.log(`after the job of ${agentId}: ${problem.message}`),
  );
  Transcript.setLive(agentId, false);
  Mcp.routineRuns.delete(agentId);
  if (!state.queue.length && !WaitingTurns.has(agentId)) clearWaiting(agentId);
  if (worked) Inbox.recovered(agentId);
  if (!state.quiet && !state.tid) {
    const wentWell = worked && !state.failed;
    Jobs.turnEnd(agentId, wentWell, said);
    Approvals.Reminders.asked(agentId, wentWell ? Jobs.question(said) : '');
  }
  WaitingTurns.tellAll(state.done, worked, said);
  if (state.queue.length) return runTurn(agentId, state.queue.join('\n\n'), state.later);
  const isDue = !state.quiet && worked && Handover.isDue(db.agents[agentId]);
  if (isDue && db.agents[agentId]!.wantsFresh && startHandover(agentId, ENGINE)) return;
  if (isDue) tidyWhenQuiet(agentId, ENGINE);
  runNextWaiting();
}

function refused(agentId: string, text: string, tid: string | null) {
  const stop = Control.blocked(agentId);
  if (!stop) return false;
  Control.refuse(agentId, tid, stop);
  Jobs.refused(agentId, text, stop.kind);
  Transcript.setLive(agentId, false);
  return true;
}

async function getReady({ agent, text, fresh }: Asked): Promise<Ready> {
  const mayUseComputer = !isLead(agent.id) && !text.startsWith(REFLECTION);
  const wasSpoken = !fresh && isLead(agent.id) && BY_VOICE.test(text);
  const [hasComputer, onScreen, brain] = await Promise.all([
    mayUseComputer ? BotComputer.couldStart().catch(() => false) : false,
    wasSpoken ? Focus.voiceNote().catch(() => '') : '',
    Models.resolve(agent.id, { routine: fresh }).catch((error: Error) => ({ error: error.message })),
  ]);
  return { hasComputer, onScreen, brain };
}

const stateOf = ({ done, fresh, tid }: Asked, hold: Job): Job =>
  fresh
    ? { queue: hold.queue, done, later: hold.later, tid }
    : { queue: [], done: [...done, ...hold.later], later: [] };

function withNotes({ agent, text, fresh }: Asked, onScreen: string) {
  const card = !fresh && isLead(agent.id) ? MacControl.cardNote() : '';
  return (card || '') + (onScreen || '') + text;
}

function start(asked: Asked, hold: Job, { hasComputer, onScreen, brain }: Ready) {
  const { agent, fresh, tid } = asked;
  running.delete(agent.id);
  const text = withNotes(asked, onScreen);
  const state = stateOf(asked, hold);
  if ('error' in brain) {
    Transcript.append(tid || agent.id, { kind: 'notice', text: 'The Bot hit an error: ' + brain.error });
    running.set(agent.id, state);
    failAlert(agent.id);
    return finish(agent.id, state, false);
  }
  state.asked = [text, ...hold.queue].join('\n\n');
  if (brain.standIn) sayStandIn(agent.id, tid, brain);
  const whole = () =>
    Models.catchUp(agent, brain.lane, Handover.withRecent(agent, withRoutineNotes(agent, state.asked!)));
  const turn = { agent, text: fresh ? text : whole(), state, hasComputer, fresh, brain };
  if (brain.kind === 'api') return runApiTurn(turn as ApiTurn, ENGINE);
  startClaude(turn as ClaudeTurn, ENGINE);
}

export function runTurn(
  agentId: string,
  text: string,
  done: WhenDone[] = [],
  fresh = false,
  tid: string | null = null,
): void {
  cancelTidying(agentId);
  Approvals.setTask(agentId, text);
  Approvals.startClean(agentId);
  const agent = db.agents[agentId];
  if (!agent || refused(agentId, text, tid)) {
    WaitingTurns.tellAll(done, false);
    return runNextWaiting();
  }
  const hold: Job = { waking: true, child: { kill() {} }, queue: [], done, later: [], tid };
  running.set(agentId, hold);
  Folders.startJob(agentId);
  Transcript.setLive(agentId, true);
  if (fresh) Mcp.routineRuns.add(agentId);
  else Jobs.turnStart(agentId, text);
  const asked = { agent, text, done, fresh, tid };
  getReady(asked).then(ready => start(asked, hold, ready));
}

export const ENGINE: Engine = { finish, runTurn };
