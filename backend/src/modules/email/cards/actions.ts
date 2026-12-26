import { save } from '../../../lib/store.ts';
import type { Tone } from '../../../../shared/mailCard.ts';
import { sendingAccount } from '../accounts.ts';
import { people } from '../compose.ts';
import { inTone } from '../tones.ts';
import type { CardAction, FileAction } from '../types.ts';
import { copyForMail, fitsInMail, uploadedFile } from './attachments.ts';
import { change, editedCard, findCard, latestCard, messageIdFor, tellBot } from './card.ts';
import { keepInDrafts, sendAfterWait, takeBack } from './sending.ts';

const TOLD_LENGTH = 4000;

function edit(action: CardAction) {
  editedCard(action);
  save();
  return { ok: true };
}

function askForChange(action: CardAction) {
  const { mail } = latestCard(action);
  save();
  const copies = [mail.cc && `Cc: ${mail.cc}\n`, mail.bcc && `Bcc: ${mail.bcc}\n`].filter(Boolean).join('');
  tellBot(
    String(action.agentId),
    `the user wants the open email changed (draft_email with change set to true). It now reads:\nTo: ${mail.to}\n${copies}Subject: ${mail.subject}\n\n${mail.body.slice(0, TOLD_LENGTH)}`,
  );
  return { ok: true };
}

function send(action: CardAction) {
  const { row, mail } = latestCard(action);
  people(mail.to, true);
  people(mail.cc);
  people(mail.bcc);
  fitsInMail(mail.files);
  sendAfterWait(action.agentId, row, mail);
}

function undo({ agentId, id }: CardAction) {
  const { row, mail } = findCard(agentId, id);
  takeBack(agentId, row, mail);
}

async function keep(action: CardAction) {
  const { row, mail } = latestCard(action);
  await keepInDrafts(action.agentId, row, mail);
}

function addFile(action: FileAction) {
  const { row, mail } = editedCard(action);
  const file = uploadedFile(action.path);
  const files = fitsInMail([...mail.files, copyForMail(mail.id, file, action.name)]);
  change(action.agentId, row, { files });
}

function removeFile(action: FileAction) {
  const { row, mail } = editedCard(action);
  change(action.agentId, row, { files: mail.files.filter(file => file.path !== action.path) });
}

export async function changeTone(action: CardAction, tone: Tone | null) {
  const { mail } = latestCard(action);
  save();
  const { body, rev } = mail;
  const original = mail.original ?? body;
  const written = tone ? await inTone(original, tone) : original;
  const { row, mail: latest } = findCard(action.agentId, action.id);
  if (latest.status !== 'edit' || latest.rev !== rev || latest.body !== body)
    throw new Error('The email changed in the meantime, so it was left as it is.');
  const kept = tone ? { tone, original } : { tone: undefined, original: undefined };
  change(action.agentId, row, { ...kept, body: written, rev: rev + 1, fault: '' });
}

export function changeFrom(action: CardAction, address: string) {
  const { row, mail } = latestCard(action);
  const { address: from, signature = '' } = sendingAccount(address);
  change(action.agentId, row, { from, signature, messageId: messageIdFor(from), rev: mail.rev + 1 });
}

export const OPS = {
  'mail-edit': edit,
  'mail-ask': askForChange,
  'mail-send': send,
  'mail-undo': undo,
  'mail-keep': keep,
  'mail-file': addFile,
  'mail-unfile': removeFile,
};
