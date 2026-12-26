import path from 'node:path';
import * as Platform from '../../../lib/platform.ts';
import { rid } from '../../../lib/store.ts';
import * as Transcript from '../../../lib/transcript.ts';
import { prepare, withoutSignature } from '../compose.ts';
import type { CardMail, CardRequest, PreparedMail } from '../types.ts';
import { copyForMail, fitsInMail } from './attachments.ts';
import { change, messageIdFor, openCard } from './card.ts';

const CHANGEABLE = ['to', 'cc', 'bcc', 'subject', 'body'] as const;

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

export function putCard(agentId: string, id: string, prepared: PreparedMail, isBills = false) {
  const { from } = prepared;
  const fresh = { status: 'edit', fault: '', messageId: messageIdFor(from), rev: 1 } as const;
  const mail: CardMail = { ...prepared, id, ...fresh, ...(isBills && { isBills }) };
  Transcript.append(agentId, { id, kind: 'send-message', message: { type: 'mail-card', mail } });
  return mail;
}

function newWords(request: CardRequest, signature = '') {
  const given = CHANGEABLE.filter(field => request[field] !== undefined);
  const words: Partial<PreparedMail> = Object.fromEntries(
    given.map(field => [field, String(request[field])]),
  );
  return { ...words, ...(words.body && { body: withoutSignature(words.body, signature) }) };
}

export async function propose(agentId: string, request: CardRequest) {
  const paths = await filesFor(agentId, request.files);
  const open = request.change ? openCard(agentId) : null;
  if (request.change && !open)
    throw new Error('There is no open email in this chat to change. Leave change out to write a new one.');
  const before = open?.body.message!.mail;
  const id = before?.id || rid('mail_');
  const prepared = before ?? (await prepare(request));
  const files = paths.length || !before ? fitsInMail(paths.map(file => copyForMail(id, file))) : before.files;
  if (open && before) {
    const tone = { tone: undefined, original: undefined };
    change(agentId, open, {
      ...newWords(request, before.signature),
      ...tone,
      files,
      fault: '',
      rev: before.rev + 1,
    });
  } else putCard(agentId, id, { ...prepared, files });
  const mail = { ...prepared, ...newWords(request, prepared.signature) };
  const signed = prepared.signature ? ' Their signature is added under it, so leave it out of the text.' : '';
  return `The email ${before ? 'was changed' : 'is'} in this chat, from ${mail.from} to ${mail.to}. The user can edit it, send it, or keep it in their Drafts.${signed} Nothing is sent until they press Send, so do not say it was sent. Do not repeat the text in your reply. If they ask for changes, call draft_email again with change set to true.`;
}
