import { save } from '../../../lib/store.ts';
import { people } from '../compose.ts';
import type { CardAction, FileAction } from '../types.ts';
import { copyForMail, fitsInMail, uploadedFile } from './attachments.ts';
import { change, editedCard, findCard, tellBot } from './card.ts';
import { keepInDrafts, sendAfterWait, takeBack } from './sending.ts';

const TOLD_LENGTH = 4000;

function edit(action: CardAction) {
  editedCard(action);
  save();
  return { ok: true };
}

function askForChange(action: CardAction) {
  const { mail } = editedCard(action);
  save();
  const copies = mail.cc ? `Cc: ${mail.cc}\n` : '';
  tellBot(
    String(action.agentId),
    `the user wants the open email changed (draft_email with change set to true). It now reads:\nTo: ${mail.to}\n${copies}Subject: ${mail.subject}\n\n${mail.body.slice(0, TOLD_LENGTH)}`,
  );
  return { ok: true };
}

function send(action: CardAction) {
  const { row, mail } = editedCard(action);
  people(mail.to, true);
  people(mail.cc);
  fitsInMail(mail.files);
  sendAfterWait(action.agentId, row, mail);
}

function undo({ agentId, id }: CardAction) {
  const { row, mail } = findCard(agentId, id);
  takeBack(agentId, row, mail);
}

async function keep(action: CardAction) {
  const { row, mail } = editedCard(action);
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

export const OPS = {
  'mail-edit': edit,
  'mail-ask': askForChange,
  'mail-send': send,
  'mail-undo': undo,
  'mail-keep': keep,
  'mail-file': addFile,
  'mail-unfile': removeFile,
};
