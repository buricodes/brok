import type { BrainNode } from '@shared/brain.ts';
import type { Star } from './sky/Graph.ts';

const KINDS: Record<string, string> = {
  memory: 'Memory',
  routine: 'Routine',
  note: 'Inbox',
  item: 'Library',
  hub: 'Topic',
  room: 'Room',
  bot: 'Bot',
};

export interface StarCard {
  kind: 'star';
  id: string;
  isMemory: boolean;
  about: string;
  name: string;
  detail: string;
}
export interface TalkCard {
  kind: 'talk';
  bot: BrainNode;
  words: string;
  level: number;
  stage: 'listening' | 'sending' | 'over';
}
export interface AnswerCard {
  kind: 'answer';
  question: string;
  answer: string;
}
export type Card = StarCard | TalkCard | AnswerCard;

const timeOf = (at: number | string) =>
  new Date(at).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

export function starCard(star: Star, isRunning: boolean): StarCard {
  const { id, type, name, at, links, purpose, detail } = star;
  const isBot = type === 'bot';
  return {
    kind: 'star',
    id,
    name,
    isMemory: type === 'memory',
    about: [KINDS[type] ?? '', at ? timeOf(at) : '', `${links} link${links === 1 ? '' : 's'}`]
      .filter((part, place) => part || !place)
      .join(' · '),
    detail: isBot ? (purpose || 'Bot') + (isRunning ? '\nWorking right now.' : '') : (detail ?? ''),
  };
}
