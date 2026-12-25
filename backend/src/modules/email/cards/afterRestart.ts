import { db } from '../../../lib/store.ts';
import type { CardMail, MailCardStatus } from '../types.ts';
import { change } from './card.ts';

const WHAT_HAPPENED: Partial<Record<MailCardStatus, Pick<CardMail, 'status' | 'fault'>>> = {
  wait: { status: 'edit', fault: 'Brok was closed before it went out, so it was not sent.' },
  keeping: {
    status: 'edit',
    fault: 'Brok was closed while it was being saved. Look in your Drafts before you save it again.',
  },
  sending: {
    status: 'unsure',
    fault: 'Brok was closed while it was going out. Look in your Sent folder before you send it again.',
  },
};

for (const [agentId, rows] of Object.entries(db.transcripts || {}))
  for (const row of rows) {
    const message = row.body.message;
    if (message?.type !== 'mail-card') continue;
    const news = WHAT_HAPPENED[message.mail!.status];
    if (news) change(agentId, row, news);
  }
