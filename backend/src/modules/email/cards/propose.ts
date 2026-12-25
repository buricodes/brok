import crypto from 'node:crypto';
import path from 'node:path';
import * as Platform from '../../../lib/platform.ts';
import { rid } from '../../../lib/store.ts';
import * as Transcript from '../../../lib/transcript.ts';
import { prepare } from '../compose.ts';
import type { CardMail, CardRequest } from '../types.ts';
import { copyForMail, fitsInMail } from './attachments.ts';
import { change, openCard } from './card.ts';

const CHANGEABLE = ['to', 'cc', 'subject', 'body'] as const;

async function filesFor(agentId: string, asked: unknown) {
  const { touchesSecret } = await import('../../approvals/index.ts');
  const ownFolder = path.join(Platform.DATA, 'bots', agentId);
  return ([] as unknown[]).concat(asked || []).map(given => {
    const file = path.resolve(ownFolder, String(given).replace(/^~(?=\/)/, Platform.HOME));
    if (touchesSecret(agentId, 'Read', { file_path: file }))
      throw new Error('That file holds passwords or keys, so it cannot go into an email.');
    return file;
  });
}

const newWords = (request: CardRequest) =>
  Object.fromEntries(
    CHANGEABLE.filter(field => request[field] !== undefined).map(field => [field, String(request[field])]),
  );

export async function propose(agentId: string, request: CardRequest) {
  const paths = await filesFor(agentId, request.files);
  const open = request.change ? openCard(agentId) : null;
  if (request.change && !open)
    throw new Error('There is no open email in this chat to change. Leave change out to write a new one.');
  const before = open?.body.message!.mail;
  const base = before ? { ...before, ...newWords(request) } : await prepare(request);
  const id = before?.id || rid('mail_');
  const files = paths.length || !before ? fitsInMail(paths.map(file => copyForMail(id, file))) : before.files;
  const mail: CardMail = {
    ...base,
    id,
    files,
    status: 'edit',
    fault: '',
    messageId: before?.messageId || `<${crypto.randomUUID()}@${base.from.split('@')[1]}>`,
    rev: (before?.rev || 0) + 1,
  };
  if (open) change(agentId, open, mail);
  else Transcript.append(agentId, { id, kind: 'send-message', message: { type: 'mail-card', mail } });
  return `The email ${before ? 'was changed' : 'is'} in this chat, from ${mail.from} to ${mail.to}. The user can edit it, send it, or keep it in their Drafts. Nothing is sent until they press Send, so do not say it was sent. Do not repeat the text in your reply. If they ask for changes, call draft_email again with change set to true.`;
}
