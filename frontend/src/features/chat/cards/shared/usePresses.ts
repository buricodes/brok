import { useRef, useState } from 'react';
import { wordsOf } from '@/lib/saving.ts';

export function usePresses(onProblem: (words: string) => void) {
  const running = useRef(new Set<string>());
  const [busy, setBusy] = useState<string[]>([]);
  const show = () => setBusy([...running.current]);

  async function attempt(action: () => unknown) {
    try {
      await action();
    } catch (problem) {
      onProblem(wordsOf(problem));
    }
  }

  async function press(name: string, action: () => unknown) {
    if (running.current.has(name)) return;
    running.current.add(name);
    show();
    await attempt(action);
    running.current.delete(name);
    show();
  }

  return { press, attempt, isBusy: (name: string) => busy.includes(name) };
}
