import { now } from '../../../lib/store.ts';
import * as Handover from '../../engine/handover.ts';
import type { Agent } from '../../../types/data.ts';
import { isLeadBot } from '../repository.ts';

const MOVED =
  '[Brok system] You have moved to another model and you are still the same Bot. These are the latest messages of your chat with the user, for context only. They are already dealt with, so do not answer them again:\n';
const NEW_MESSAGE = '\n\n[Brok system] The new message starts here:\n';

function laneBefore(agent: Agent, lane: string) {
  if (agent.lane != null) return agent.lane;
  if (isLeadBot(agent.id)) return 'api';
  return agent.sessionId ? 'claude' : lane;
}

function messagesSince(agentId: string, since: number) {
  const messages = Handover.recentMessages(agentId);
  while (messages.length && messages.at(-1)!.from === 'User') messages.pop();
  return messages.filter(message => message.at > since);
}

export function catchUp(agent: Agent, lane: string, text: string) {
  const before = laneBefore(agent, lane);
  agent.lane = lane;
  if (before === lane) return text;
  const missed = messagesSince(agent.id, agent.laneSeen?.[lane] || 0);
  if (!missed.length) return text;
  const told = missed.map(
    message => `${message.from} (${new Date(message.at).toLocaleString()}): ${message.text}`,
  );
  return MOVED + told.join('\n\n') + NEW_MESSAGE + text;
}

export function markLane(agent: Agent, lane: string) {
  agent.laneSeen ??= {};
  agent.laneSeen[lane] = now();
}
