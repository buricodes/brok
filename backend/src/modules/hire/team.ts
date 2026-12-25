import { db, save } from '../../lib/store.ts';
import * as Engine from '../engine/index.ts';
import * as Brain from '../memory/index.ts';
import { Attention } from '../approvals/index.ts';
import * as Transcript from '../../lib/transcript.ts';
import * as BotFiles from '../bots/sharing/index.ts';
import { byId } from './suggest.ts';
import { needsMail } from './match.ts';
import type { Agent } from '../../types/data.ts';
import type { HelperBot } from './types.ts';

type Living = (since: number) => ReturnType<typeof Brain.live>;
type Send = (agentId: string, text: string) => void;

export const agentOf = (id: string) => Object.values(db.agents).find(agent => agent.freshFrom === id);
const hasMail = () => (db.emailAccounts || []).length > 0;

export function add(id: string) {
  const bot = byId(id);
  if (!bot) throw new Error('That suggestion is gone. Ask again and Brok finds it.');
  return BotFiles.addReady(bot);
}

function dressTheLead() {
  const lead = db.agents[db.settings.mainAgentId!];
  if (!lead) return;
  lead.avatarShape ||= 'teardrop';
  lead.faceColor ||= 'magenta';
  save();
  Transcript.emitRoster(lead.id, 2);
}

export function keep(ids: string[], offered: string[]) {
  dressTheLead();
  for (const id of offered) {
    const agent = agentOf(id);
    if (!ids.includes(id) && agent && !BotFiles.spokenTo(agent.id)) BotFiles.undoReady(agent.id);
  }
  return ids.map(id => ({ id, agentId: add(id)!.id }));
}

const lastWords = (agentId: string) =>
  (db.transcripts[agentId] || []).findLast(row => row.kind === 'message' && row.body.role === 'assistant');

function phaseOf(bot: HelperBot, agent: Agent) {
  if (Attention.listPending().some(item => item.botId === agent.id)) return 'asks';
  if (Engine.runningIds().includes(agent.id)) return 'works';
  if (lastWords(agent.id)) return 'done';
  if (agent.firstJobAt) return 'stopped';
  return needsMail(bot) && !hasMail() ? 'mail' : 'waits';
}

export function status(ids: string[]) {
  const steps = (Brain.live as Living)(0).steps;
  return ids.flatMap(id => {
    const bot = byId(id);
    const agent = bot && agentOf(id);
    if (!agent) return [];
    return [
      {
        id,
        agentId: agent.id,
        name: agent.name,
        phase: phaseOf(bot, agent),
        step: steps.findLast(step => step.botId === agent.id)?.summary || '',
      },
    ];
  });
}

const firstJob = (bot: HelperBot) =>
  `[Brok system] The user just added you while setting up their team and saw that this is your first job: “${bot.first}”. Do it now, then report in a few short sentences, starting with your name and what you found. Only read and write drafts, change nothing. If you need an app, a detail or a choice from the user, ask for exactly that and stop.`;

export function start(ids: string[]) {
  for (const { id, agentId, phase } of status(ids)) {
    if (phase !== 'waits') continue;
    db.agents[agentId]!.firstJobAt = Date.now();
    save();
    (Engine.sendUserMessage as Send)(agentId, firstJob(byId(id)!));
  }
  return status(ids);
}
