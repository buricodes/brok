import type { Mail, MailWords } from '@shared/mailCard.ts';
import { callBrok } from '@/lib/api.ts';
import { pickFiles } from '@/lib/pickFiles.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';
import { useStore } from '@/lib/Store.ts';
import { uploadFile } from '@/lib/uploadFile.ts';
import type { ChatAround } from '../../chat.ts';
import { keptStates } from '../shared/keptStates.ts';
import { dropSave, saveSoon } from '../shared/lateSaves.ts';
import { usePresses } from '../shared/usePresses.ts';

interface Writing {
  hasCopyLine: boolean;
  rev: number;
  typed: Partial<MailWords>;
}

const NOT_SENDABLE = /address|who it goes/;
const writingOf = keptStates<Writing>({ hasCopyLine: false, rev: 0, typed: {} });

function wordsIn(mail: Mail, { rev, typed }: Writing): MailWords {
  const { to, cc, subject, body } = mail;
  return { to, cc, subject, body, ...(rev === mail.rev ? typed : {}) };
}

export function useMail(rowId: string, mail: Mail, { bot, tools }: ChatAround, onWrongAddress: () => void) {
  const writing = writingOf(rowId);
  const words = wordsIn(mail, useStore(writing));
  const { press, isBusy } = usePresses(tools.note);
  const call = (action: string, more: object = {}) =>
    callBrok(action, { agentId: bot.id, id: rowId, ...wordsIn(mail, writing.state), ...more }, doneSchema);

  function write(line: keyof MailWords, text: string) {
    const { rev, typed } = writing.state;
    writing.change({ rev: mail.rev, typed: { ...(rev === mail.rev ? typed : {}), [line]: text } });
    saveSoon(rowId, () => call('mail-edit'));
  }

  async function run(action: string, more?: object) {
    dropSave(rowId);
    await call(action, more);
  }

  async function send() {
    try {
      await run('mail-send');
    } catch (problem) {
      if (NOT_SENDABLE.test(wordsOf(problem))) onWrongAddress();
      throw problem;
    }
  }

  async function addFiles() {
    for (const file of await pickFiles({ multiple: true }))
      try {
        const { path } = await uploadFile(bot.id, file);
        const { to, cc, subject, body } = wordsIn(mail, writing.state);
        const added = { agentId: bot.id, id: rowId, path, name: file.name, to, cc, subject, body };
        await callBrok('mail-file', added, doneSchema);
      } catch (problem) {
        tools.note(wordsOf(problem));
      }
  }

  async function askForChange() {
    await run('mail-ask');
    const { body, subject } = wordsIn(mail, writing.state);
    tools.quote('The email', body || subject);
  }

  return {
    words,
    hasCopyLine: !!mail.cc || writing.state.hasCopyLine,
    isBusy,
    write,
    addFiles,
    showCopyLine: () => writing.show({ hasCopyLine: true }),
    send: () => press('send', send),
    keep: () => press('keep', () => run('mail-keep')),
    undo: () => press('undo', () => run('mail-undo')),
    ask: () => press('ask', askForChange),
    removeFile: (path: string) => press(`remove ${path}`, () => run('mail-unfile', { path })),
  };
}

export type MailTools = ReturnType<typeof useMail>;
