import * as Transcript from '../../lib/transcript.ts';
import type { NewsNote, SpaceAsk, TeamWork } from '../../../../shared/postedCards.ts';

interface Cards {
  team: TeamWork;
  space: SpaceAsk;
  news: NewsNote;
}

const GONE = 'That card is not in this chat any more.';

export function openCard<Name extends keyof Cards>(agentId: string, id: string, name: Name) {
  const row = Transcript.find(agentId, id);
  const message = row?.body.message;
  const card = message?.[name] as Cards[Name] | undefined;
  if (!row || !message || !card) throw new Error(GONE);
  const change = (news: Partial<Cards[Name]>) =>
    Transcript.update(agentId, row, { message: { ...message, [name]: { ...card, ...news } } });
  return { card, change };
}
