import { useState } from 'react';
import { madeRoutineSchema, readWordsSchema, type Condition, type Routine } from '@shared/routines.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';
import { desk } from '../Desk.ts';
import type { PageTools } from '../tools.ts';
import { DOES, SAVES_THE_FILE, withChange } from './startWords.ts';
import { useTriedEmails } from './useTriedEmails.ts';

const MOST_WORDS = 12;

export interface StartEditorProps {
  routine: Routine | null;
  agentId: string;
  onLeave: () => void;
  onReload: () => Promise<unknown>;
}

function startOf(routine: Routine | null, agentId: string) {
  return {
    agentId: routine?.agentId ?? agentId,
    when: routine?.look.when ?? null,
    account: routine?.look.inbox ?? '',
    does: DOES[0] as string,
    words: '',
    fault: '',
    made: '',
    isInOwnWords: false,
    isReading: false,
    isSaving: false,
  };
}

export function useStart({ routine, agentId, onLeave, onReload }: StartEditorProps, tools: PageTools) {
  const [start, setStart] = useState(() => startOf(routine, agentId || tools.mainBot));
  const patch = (change: Partial<typeof start>) => setStart(last => ({ ...last, ...change }));
  const isLink = routine?.look.on === 'link';
  const emails = useTriedEmails(!isLink, start, fault => patch({ fault }));
  const { when, account, does, made } = start;

  async function setWhen(next: Condition | null, change: Partial<typeof start> = {}) {
    patch({ when: next, made: '', ...change });
    if (!isLink) await emails.check(next, change.account ?? account);
  }
  const changeWhen = (change: Condition) => setWhen(withChange(when, change));

  async function readWords() {
    const text = start.words.trim();
    if (isLink) {
      const about = text
        .split(',')
        .map(word => word.trim())
        .filter(Boolean);
      return changeWhen({ about: about.slice(0, MOST_WORDS) });
    }
    patch({ isReading: true, fault: '', words: text });
    try {
      const read = await callBrok('routine-words', { text }, readWordsSchema);
      const bot = read.bot && !routine ? { agentId: read.bot } : {};
      const what = read.does ? { does: read.does } : {};
      await setWhen(read.when, { ...bot, ...what, isInOwnWords: false, words: '' });
    } catch (problem) {
      patch({ fault: wordsOf(problem) });
    } finally {
      patch({ isReading: false });
    }
  }

  async function keepChange({ automationId: id }: Routine) {
    await callBrok('routine-when', { id, when }, doneSchema);
    await onReload();
    desk.change({ openRoutine: id });
    onLeave();
    tools.onNote('Kept');
  }
  async function makeNew() {
    const wish = { agentId: start.agentId, when, does, account };
    const { id } = await callBrok('routine-make', wish, madeRoutineSchema);
    await onReload();
    desk.change({ openRoutine: id });
    patch({ made: id });
  }

  return {
    ...start,
    isLink,
    emails,
    changeWhen,
    readWords,
    type: (words: string) => patch({ words }),
    useOwnWords: () => patch({ isInOwnWords: true }),
    chooseBot: (id: string) => patch({ agentId: id, made: '' }),
    async chooseAccount(address: string) {
      patch({ account: address });
      await emails.check(when, address);
    },
    async chooseWork(work: string) {
      patch({ does: work, made: '' });
      if (work === SAVES_THE_FILE) await changeWhen({ file: true });
    },
    async keep() {
      if (start.isSaving) return;
      patch({ isSaving: true });
      try {
        await (routine ? keepChange(routine) : makeNew());
      } finally {
        patch({ isSaving: false });
      }
    },
    async undo() {
      patch({ made: '' });
      await callBrok('routine-remove', { id: made }, doneSchema);
      await onReload();
    },
  };
}
export type Start = ReturnType<typeof useStart>;
