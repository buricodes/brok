import { useRef } from 'react';
import { callBrok } from '@/lib/api.ts';
import { useChatTools } from '../../chatTools.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';

export function useCardRequest() {
  const { note } = useChatTools();
  const isSending = useRef(false);
  return async (action: string, input: object) => {
    if (isSending.current) return false;
    isSending.current = true;
    try {
      await callBrok(action, input, doneSchema);
      return true;
    } catch (problem) {
      note(wordsOf(problem));
      return false;
    } finally {
      isSending.current = false;
    }
  };
}
