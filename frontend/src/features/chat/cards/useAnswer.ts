import { useRef, useState } from 'react';
import { wordsOf } from '@/lib/saving.ts';
import { useChatTools } from '../chatTools.ts';

export function useAnswer() {
  const { note } = useChatTools();
  const isBusy = useRef(false);
  const [sending, setSending] = useState('');

  async function answer(name: string, send: () => Promise<unknown>) {
    if (isBusy.current) return false;
    isBusy.current = true;
    setSending(name);
    try {
      await send();
      return true;
    } catch (problem) {
      note(wordsOf(problem));
      return false;
    } finally {
      isBusy.current = false;
      setSending('');
    }
  }
  return { sending, answer };
}
