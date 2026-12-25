import { useEffect, useRef, useState } from 'react';
import { searchAnswerSchema, type Said } from '@shared/finder.ts';
import { callBrok } from '@/lib/api.ts';
import { listThings } from './listThings.ts';
import type { FinderActions } from './things.ts';

const PAUSE_MS = 180;
const SHORTEST = 2;

export function useFinder(actions: FinderActions) {
  const [typed, setTyped] = useState('');
  const [around, setAround] = useState(actions.readThings);
  const [answer, setAnswer] = useState<{ typed: string; said: Said[] }>({ typed: '', said: [] });
  const [at, setAt] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const asked = useRef(0);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      asked.current++;
    },
    [],
  );

  const said = answer.typed === typed ? answer.said : [];
  const things = listThings({ typed, around, said }, actions);
  const last = Math.max(0, things.length - 1);

  async function search(words: string, turn: number) {
    const { messageMatches } = await callBrok('search', { q: words.trim() }, searchAnswerSchema).catch(
      () => ({
        messageMatches: [],
      }),
    );
    if (turn !== asked.current) return;
    setAround(actions.readThings());
    setAnswer({
      typed: words,
      said: messageMatches.filter(({ agentId }) => actions.nameOf(agentId) !== undefined),
    });
  }
  function type(words: string) {
    setTyped(words);
    setAt(0);
    setAround(actions.readThings());
    clearTimeout(timer.current);
    const turn = ++asked.current;
    if (words.trim().length < SHORTEST) return;
    timer.current = setTimeout(() => void search(words, turn), PAUSE_MS);
  }
  return { typed, mainBot: around.mainBot, things, at: Math.min(at, last), type, setAt };
}
