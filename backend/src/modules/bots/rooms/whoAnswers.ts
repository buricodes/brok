import type { Agent } from '../../../types/data.ts';
import { botOf } from '../repository.ts';
import { conversation, membersOf } from './words.ts';

const WAIT_MS = 8000;
const TALK_LENGTH = 1500;

const isNamedIn = (text: string) => (id: string) => {
  const name = botOf(id)!.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\w])@?${name}\\b`, 'i').test(text);
};
const tooSlow = () => new Promise<never>((_, reject) => setTimeout(() => reject(new Error('slow')), WAIT_MS));

function question(room: Agent, ids: string[], text: string) {
  const roster = ids
    .map(id => `${id}: ${botOf(id)!.name}, ${botOf(id)!.purpose || 'general Bot'}`)
    .join('\n');
  return `You route messages in a group chat of AI Bots. Pick only the Bots whose job fits this message, most relevant first. Pick every Bot only if the user clearly asks everyone. If nobody fits, pick the single best one.\n\nBots:\n${roster}\n\nRecent chat:\n${conversation(room.id).slice(-TALK_LENGTH)}\n\nNew message from the user: ${text}\n\nReply with JSON only: {"ids":["..."]}`;
}

async function pickedByModel(room: Agent, ids: string[], text: string) {
  const Config = await import('../../../config/config.ts');
  if (!Config.apiReady()) return null;
  const Models = await import('../../models/index.ts');
  const asked = question(room, ids, text);
  try {
    const answer = await Promise.race([Models.complete(asked), tooSlow()]);
    const json = answer.slice(answer.indexOf('{'), answer.lastIndexOf('}') + 1);
    const picked = (JSON.parse(json).ids || []).filter((id: string) => ids.includes(id));
    return picked.length ? [...new Set<string>(picked)] : null;
  } catch {
    return null;
  }
}

export async function whoAnswers(room: Agent, text: string): Promise<string[]> {
  const ids = membersOf(room);
  const named = ids.filter(isNamedIn(text));
  if (named.length) return named;
  if (ids.length < 2) return ids;
  return (await pickedByModel(room, ids, text)) || ids;
}
