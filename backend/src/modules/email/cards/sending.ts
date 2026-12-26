import { db, now } from '../../../lib/store.ts';
import type { Row } from '../../../types/data.ts';
import { keep, sendNow } from '../send.ts';
import { Unsure } from '../smtp.ts';
import type { CardMail } from '../types.ts';
import { change, findCard, nameOf, tellBot } from './card.ts';

const UNDO_MS = Number(process.env.BROK_MAIL_WAIT) || 10_000;
const TOLD_LENGTH = 4000;

const timers = new Map<string, NodeJS.Timeout>();
const busy = new Set<string>();

async function send(agentId: string, id: string) {
  timers.delete(id);
  const { row, mail } = findCard(agentId, id);
  if (mail.status !== 'wait') return;
  busy.add(id);
  change(agentId, row, { status: 'sending' });
  try {
    const { refused } = await sendNow(mail);
    if (mail.isBills) db.settings.billsGoTo = mail.to;
    change(agentId, row, { status: 'sent', sentAt: now(), refused });
    tellBot(agentId, `the user sent ${nameOf(mail)}. What went out:\n${mail.body.slice(0, TOLD_LENGTH)}`);
  } catch (error) {
    const reason = (error as Error).message;
    if (error instanceof Unsure) change(agentId, row, { status: 'unsure', fault: reason });
    else change(agentId, row, { status: 'edit', fault: `It was not sent. ${reason}` });
  } finally {
    busy.delete(id);
  }
}

export function sendAfterWait(agentId: string, row: Row, mail: CardMail) {
  change(agentId, row, { status: 'wait', fault: '', sendAt: now() + UNDO_MS, waitMs: UNDO_MS });
  timers.set(
    mail.id,
    setTimeout(() => send(String(agentId), mail.id), UNDO_MS),
  );
}

export function takeBack(agentId: string, row: Row, mail: CardMail) {
  if (mail.status === 'unsure') return change(agentId, row, { status: 'edit', fault: '' });
  if (mail.status !== 'wait') throw new Error('Too late, it is already on its way.');
  clearTimeout(timers.get(mail.id));
  timers.delete(mail.id);
  change(agentId, row, { status: 'edit', fault: '' });
}

export async function keepInDrafts(agentId: string, row: Row, mail: CardMail) {
  if (busy.has(mail.id)) return;
  busy.add(mail.id);
  change(agentId, row, { status: 'keeping', fault: '' });
  try {
    const { where } = await keep(mail);
    change(agentId, row, { status: 'kept', where });
    tellBot(String(agentId), `the user kept ${nameOf(mail)} in their Drafts. It was not sent.`);
  } catch (error) {
    const fault = `It could not be kept in Drafts. ${(error as Error).message}`;
    change(agentId, row, { status: 'edit', fault });
  } finally {
    busy.delete(mail.id);
  }
}
