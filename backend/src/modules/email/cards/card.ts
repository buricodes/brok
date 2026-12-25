import { db } from '../../../lib/store.ts';
import * as Transcript from '../../../lib/transcript.ts';
import type { Row } from '../../../types/data.ts';
import type { CardAction, CardMail } from '../types.ts';

const LONGEST = { to: 2000, cc: 2000, subject: 500, body: 200_000 };
type Field = keyof typeof LONGEST;

interface Card {
  row: Row;
  mail: CardMail;
}
type Tell = (agentId: string, text: string) => void;

let tell: Tell = () => {};
export const setTell = (tellBot: Tell) => {
  tell = tellBot;
};
export const tellBot = (agentId: string, text: string) => tell(agentId, text);

export function findCard(agentId: unknown, id: unknown): Card {
  const row = Transcript.find(String(agentId), String(id));
  const message = row?.body.message;
  if (message?.type !== 'mail-card') throw new Error('That email is not in this chat any more.');
  return { row, mail: message.mail } as Card;
}

export function change(agentId: string, row: Row, news: Partial<CardMail>) {
  const mail = { ...row.body.message!.mail!, ...news };
  Transcript.update(agentId, row, { message: { type: 'mail-card', mail } });
}

export const openCard = (agentId: string) =>
  (db.transcripts[agentId] || []).findLast(
    ({ body }) => body.message?.type === 'mail-card' && body.message.mail!.status === 'edit',
  );

function takeOver(mail: CardMail, edited: CardAction) {
  for (const [field, longest] of Object.entries(LONGEST) as [Field, number][]) {
    const text = edited[field];
    if (typeof text === 'string') mail[field] = text.slice(0, longest);
  }
}

export function editedCard(action: CardAction): Card {
  const card = findCard(action.agentId, action.id);
  if (card.mail.status !== 'edit') throw new Error('This email can no longer be changed.');
  takeOver(card.mail, action);
  return card;
}

export const nameOf = (mail: CardMail) => `the email to ${mail.to} (“${mail.subject || 'no subject'}”)`;
