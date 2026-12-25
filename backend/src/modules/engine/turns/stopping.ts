import { db } from '../../../lib/store.ts';
import * as Transcript from '../../../lib/transcript.ts';
import { Control } from '../../bots/index.ts';
import * as MacControl from '../../mac/index.ts';
import * as Jobs from '../../tasks/index.ts';
import * as QuickAnswer from '../quickAnswer/index.ts';
import { running } from '../running.ts';
import * as WaitingTurns from './waitingTurns.ts';

const KILL_AFTER_MS = 3000;
const NAME_LENGTH = 80;

export function interrupt(agentId: string) {
  if (!running.get(agentId)?.waking) Jobs.stopping(agentId);
  MacControl.stop(agentId);
  running.get(agentId)?.child?.kill('SIGINT');
}

export function stopForPause(agentId: string) {
  if (agentId === db.settings.mainAgentId && !Control.pausedIds().includes(agentId)) return;
  WaitingTurns.drop(agentId);
  const job = running.get(agentId);
  if (!job) return;
  job.queue.length = 0;
  interrupt(agentId);
}

function endPrograms(programs: { pid: number }[], signal: NodeJS.Signals) {
  for (const { pid } of programs)
    try {
      process.kill(pid, signal);
    } catch {}
}

export async function stopStep(agentId: string) {
  const job = running.get(agentId);
  const name = db.agents[agentId]?.name || 'The Bot';
  if (!job?.info) return { error: `${name} is not running a job right now.` };
  const programs = await QuickAnswer.tree(job.info().pid);
  if (!programs.length)
    return {
      error: `${name} is not running a command right now, so there is no step to stop. Stop ends the whole job.`,
    };
  const stopped = programs
    .filter(({ cmd }) => !QuickAnswer.isWrapper(cmd))
    .map(({ cmd }) => cmd.slice(0, NAME_LENGTH));
  endPrograms(programs, 'SIGTERM');
  setTimeout(() => endPrograms(programs, 'SIGKILL'), KILL_AFTER_MS);
  const what = stopped.length ? stopped.map(cmd => `\`${cmd}\``).join(', ') : 'the running command';
  Transcript.append(job.tid || agentId, {
    kind: 'notice',
    text: `You stopped ${what}. ${name} carries on with the job.`,
  });
  job.steer?.(
    `[The user stopped the command you were running (${what}). Do not start it again unless they ask. Tell them in one line where things stand and what you will do next.]`,
  );
  return { ok: true, stopped };
}

export async function liveReading(agentId: string) {
  const job = running.get(agentId);
  const info = job?.info?.();
  if (!info) return { running: !!job };
  const reading = await QuickAnswer.reading(info.pid);
  return { running: true, startedAt: info.startedAt, lastActAt: info.lastActAt, ...reading };
}
