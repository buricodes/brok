import * as Config from '../../../config/config.ts';
import { db, now, save } from '../../../lib/store.ts';
import * as Transcript from '../../../lib/transcript.ts';
import type { Agent } from '../../../types/data.ts';
import { Control } from '../../bots/index.ts';
import * as Models from '../../models/index.ts';
import type { Resolved } from '../../models/types.ts';
import { startClaude } from '../claude/start.ts';
import * as Handover from '../handover.ts';
import { running } from '../running.ts';
import type { ClaudeTurn, Engine, Job, WhenDone } from '../types.ts';

const say = (agentId: string, text: string) => Transcript.append(agentId, { kind: 'notice', text });

function isOnPlan(agentId: string) {
  if (Config.mode() === 'api') return false;
  const { via, provider } = Models.choiceOf(agentId);
  return via === 'plan' || (provider === 'anthropic' && db.settings.mainAgentId !== agentId);
}
export const canHandOver = (agentId: string) => !!db.agents[agentId]?.sessionId && isOnPlan(agentId);

const canStart = (agentId: string) =>
  canHandOver(agentId) &&
  !running.has(agentId) &&
  running.size < Config.maxParallel() &&
  !Control.blocked(agentId);

function keepSession(agent: Agent) {
  if (agent.wantsFresh)
    say(
      agent.id,
      `${agent.name} could not save its notes yet, so it is still in the same conversation. It will try again after a later message.`,
    );
  save();
  console.log(`handover for ${agent.name} did not finish, keeping the current session`);
}
function whenWritten(agent: Agent, transcript: string): WhenDone {
  const recent = Handover.recentMessages(agent.id);
  return (worked, said) => {
    const note = worked ? Handover.parse(said) : null;
    delete db.transcripts[transcript];
    if (!note) return keepSession(agent);
    Handover.complete(agent, note, recent);
    say(agent.id, `${agent.name} saved its habits and notes, and carried on in a lighter session.`);
  };
}

export function giveWay(agentId: string) {
  const job = running.get(agentId);
  if (!job?.isTidying) return;
  job.isCut = true;
  job.child?.kill('SIGINT');
}

export function startHandover(agentId: string, engine: Engine, { isTidying = false } = {}) {
  if (!canStart(agentId)) return false;
  const agent = db.agents[agentId]!;
  const tid = 'handover:' + agentId;
  const done = [whenWritten(agent, tid)];
  agent.handoverTriedAt = now();
  save();
  const hold: Job = { child: { kill() {} }, queue: [], done: [], later: [], isTidying };
  running.set(agentId, hold);
  if (!isTidying) Transcript.setLive(agentId, true);
  const state: Job = { queue: hold.queue, done, later: hold.later, tid, quiet: true, isTidying };
  const giveUp = () => {
    running.set(agentId, state);
    engine.finish(agentId, state, false);
  };
  const begin = (brain: Resolved) => {
    if (brain.lane === 'claude' && !hold.isCut) {
      const turn = { agent, text: Handover.PROMPT, state, hasComputer: false, fresh: false, brain };
      return startClaude(turn as ClaudeTurn, engine);
    }
    delete db.transcripts[tid];
    if (!hold.isCut) state.done = [];
    giveUp();
  };
  Models.resolve(agentId).then(begin, giveUp);
  return true;
}
