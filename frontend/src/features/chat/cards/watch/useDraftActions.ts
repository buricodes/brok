import { useState } from 'react';
import { watchDraftSchema } from '@shared/watches.ts';
import type { DraftChange } from '@/components/watch/WatchDraftForm.tsx';
import { callBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';

export function useDraftActions(id: string, onNote: (words: string) => void) {
  const [isStarting, setIsStarting] = useState(false);

  async function attempt(action: Promise<unknown>) {
    try {
      await action;
      return true;
    } catch (problem) {
      onNote(wordsOf(problem));
      return false;
    }
  }

  return {
    isStarting,
    change: (wish: DraftChange) => attempt(callBrok('watch-draft-set', { id, ...wish }, watchDraftSchema)),
    leave: () => void attempt(callBrok('watch-no', { id }, doneSchema)),
    start() {
      setIsStarting(true);
      callBrok('watch-start', { id }, doneSchema).catch(() => setIsStarting(false));
    },
  };
}
