import type { RefObject } from 'react';
import type { Mail, MailWords, Tone } from '@shared/mailCard.ts';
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
  isToOpen: boolean;
  tone: Tone | null;
  rev: number;
  typed: Partial<MailWords>;
}

const NOT_SENDABLE = /address|who it goes/;
const writingOf = keptStates<Writing>({ hasCopyLine: false, isToOpen: false, tone: null, rev: 0, typed: {} });

function wordsIn(mail: Mail, { rev, typed }: Writing): MailWords {
  const { to, cc, bcc = '', subject, body, signature = '' } = mail;
  return { to, cc, bcc, subject, body, signature, ...(rev === mail.rev ? typed : {}) };
}

function useWords(rowId: string, mail: Mail, botId: string) {
  const writing = writingOf(rowId);
  const state = useStore(writing);
  const wordsNow = () => wordsIn(mail, writing.state);
  const call = (action: string, more: object = {}) =>
    callBrok(action, { agentId: botId, id: rowId, rev: mail.rev, ...wordsNow(), ...more }, doneSchema);

  function write(line: keyof MailWords, text: string) {
    const { rev, typed } = writing.state;
    writing.change({ rev: mail.rev, typed: { ...(rev === mail.rev ? typed : {}), [line]: text } });
    saveSoon(rowId, () => call('mail-edit'));
  }
  async function run(action: string, more?: object) {
    dropSave(rowId);
    await call(action, more);
  }
  return { writing, state, words: wordsIn(mail, state), wordsNow, call, write, run };
}

type ToLine = RefObject<HTMLInputElement | null>;

function linesOf(writing: ReturnType<typeof writingOf>, { to, cc, bcc }: MailWords, toLine: ToLine) {
  const { isToOpen, hasCopyLine } = writing.state;
  return {
    isToOpen: isToOpen || !to.trim(),
    hasCopyLine: !!cc || !!bcc || hasCopyLine,
    isCopyLineNew: hasCopyLine,
    closeTo: () => writing.change({ isToOpen: false }),
    showCopyLine: () => writing.show({ hasCopyLine: true }),
    openTo() {
      writing.show({ isToOpen: true });
      toLine.current?.focus();
    },
  };
}

export function useMail(rowId: string, mail: Mail, { bot, tools }: ChatAround, toLine: ToLine) {
  const { writing, state, words, wordsNow, call, write, run } = useWords(rowId, mail, bot.id);
  const lines = linesOf(writing, words, toLine);
  const { press, attempt, isBusy } = usePresses(tools.note);

  async function send() {
    try {
      await run('mail-send');
    } catch (problem) {
      if (NOT_SENDABLE.test(wordsOf(problem))) lines.openTo();
      throw problem;
    }
  }
  async function askForChange() {
    await run('mail-ask');
    const { body, subject } = wordsNow();
    tools.quote('The email', body || subject);
  }
  const addFile = async (file: File) => {
    const { path } = await uploadFile(bot.id, file);
    await call('mail-file', { path, name: file.name });
  };

  return {
    words,
    write,
    isBusy,
    ...lines,
    tone: state.tone,
    isLocked: isBusy('tone') || isBusy('from'),
    changeFrom: (from: string) => press('from', () => run('mail-from', { from })),
    changeTone(tone: Tone | null) {
      writing.change({ tone });
      return press('tone', () => run('mail-tone', { tone }));
    },
    async addFiles() {
      for (const file of await pickFiles({ multiple: true })) await attempt(() => addFile(file));
    },
    send: () => press('send', send),
    keep: () => press('keep', () => run('mail-keep')),
    undo: () => press('undo', () => run('mail-undo')),
    ask: () => press('ask', askForChange),
    removeFile: (path: string) => press(`remove ${path}`, () => run('mail-unfile', { path })),
  };
}

export type MailTools = ReturnType<typeof useMail>;
