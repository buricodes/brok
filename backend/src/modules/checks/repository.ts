import type { Check, Wish } from '../../../../shared/checks.ts';
import { db } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import type { Agent, Row } from '../../types/data.ts';
import type { RowPlace } from './types.ts';

const ROOM = 2;

export const nameOf = (agentId: string) => db.agents[agentId]?.name || 'The Bot';
export const wantsChecks = (agentId: string) => db.agents[agentId]?.checks !== 'never';
export const isLead = (agentId: string) => db.settings.mainAgentId === agentId;
export const possibleCheckers = (workerId: string): Agent[] =>
  Object.values(db.agents).filter(
    ({ id, kind, hidden }) => id !== workerId && kind !== ROOM && !hidden && !isLead(id),
  );

const textOf = ({ body }: Row) => String(body.content || '').trim();
const isFromUser = ({ body }: Row) => body.kind === 'message' && body.role === 'user' && !body.fromAgent;

export function rowAskedIn(agentId: string, asked: string) {
  const row = (db.transcripts[agentId] ?? []).findLast(each => isFromUser(each) && !each.body.waiting);
  return row && textOf(row) && asked.includes(textOf(row)) ? row : null;
}
export const wordsOf = textOf;

export function checkOf({ agentId, rowId }: RowPlace) {
  return (Transcript.find(agentId, rowId)?.body.check as Check | undefined) ?? null;
}
export function changeCheck({ agentId, rowId }: RowPlace, news: Partial<Check>) {
  const row = Transcript.find(agentId, rowId);
  const check = row?.body.check as Check | undefined;
  if (row && (check || news.wishes))
    Transcript.update(agentId, row, { check: { ...(check as Check), ...news } });
}
export function changeWish(place: RowPlace, index: number, news: Partial<Wish>) {
  const wishes = checkOf(place)?.wishes.map((wish, at) => (at === index ? { ...wish, ...news } : wish));
  if (wishes) changeCheck(place, { wishes });
}
export const forgetChat = (tid: string) => {
  delete db.transcripts[tid];
};

const IS_OPEN = ['waiting', 'checking', 'missing'];
export function stopLeftOpen(why: string) {
  for (const [agentId, rows] of Object.entries(db.transcripts)) {
    if (agentId.startsWith('check:')) {
      forgetChat(agentId);
      continue;
    }
    for (const { entryId, body } of rows)
      if (body.check && IS_OPEN.includes((body.check as Check).state))
        changeCheck({ agentId, rowId: entryId }, { state: 'stopped', why });
  }
}
