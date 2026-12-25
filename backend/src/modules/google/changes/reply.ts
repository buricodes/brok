import * as Transcript from '../../../lib/transcript.ts';
import type { RowBody } from '../../../types/data.ts';
import { fileWith, removeUndo, saveAndTell, undoOf } from '../repository.ts';
import type { ChangeCard, ChangeReply } from '../types.ts';
import { undoChange } from './kinds.ts';
import type { OpenChange } from './open.ts';
import { endChange, openChange, showCard } from './open.ts';
import { save } from './save.ts';

type Tell = (botId: string, text: string) => void;
let tell: Tell = () => {};
export const setTell = (tellBot: Tell) => {
  tell = tellBot;
};

async function undo(botId: string, id: string) {
  const saved = undoOf(id);
  const row = Transcript.find(botId, id);
  const card = row?.body.message as ChangeCard | undefined;
  if (!saved || !row || card?.type !== 'gfile-change')
    throw new Error(
      'Brok cannot take this one back any more. Google keeps older versions under File, Version history.',
    );
  const file = fileWith(saved.file);
  await undoChange(file, saved);
  removeUndo(id);
  file.editedAt = Date.now();
  saveAndTell();
  Transcript.update(botId, row, {
    message: { ...card, ask: { ...card.ask, status: 'undone', undo: false } },
  } as Partial<RowBody>);
  tell(botId, `the user undid your last change to ${file.name}, so it is as it was before.`);
}

function alwaysAllow(change: OpenChange) {
  if (change.plan.risky)
    throw new Error('This change reaches out to the internet, so it is asked for every time.');
  change.file.mode = 'free';
  saveAndTell();
  showCard(change, { always: true });
}

const ANSWERS: Record<string, (change: OpenChange) => void> = {
  no: change =>
    endChange(
      change,
      'no',
      'The user does not want this change. Nothing was saved. Do not try again unless they ask.',
    ),
  edit: change =>
    endChange(
      change,
      'no',
      'The user wants this change to be different and is writing what they want. Nothing was saved. End your turn now with one short line and wait for their message.',
    ),
  always: change => {
    alwaysAllow(change);
    save(change);
  },
  go: change => {
    save(change);
  },
};

export async function reply({ id, agentId, act = '' }: ChangeReply) {
  if (act === 'undo') return undo(String(agentId), String(id));
  const change = openChange(String(id));
  if (change?.ask.status !== 'ask') throw new Error('This request is no longer open.');
  if (Object.hasOwn(ANSWERS, act)) ANSWERS[act]!(change);
}
