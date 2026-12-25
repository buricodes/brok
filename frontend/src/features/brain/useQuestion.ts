import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { brainAnswerSchema } from '@shared/brain.ts';
import { postToBrok } from '@/lib/api.ts';
import { listen, type Recorder } from '@/lib/sound/listen.ts';
import { readAloud, type Playback } from '@/lib/sound/playSpeech.ts';
import { warmVoice } from '@/lib/sound/speech.ts';
import { wordsOf } from '@/lib/saving.ts';
import type { AnswerCard } from './cards.ts';

const INVITATION = 'Ask the brain anything…';

interface QuestionListeners {
  onCard: (card: AnswerCard) => void;
  onAsk: () => void;
  onFound: (ids: string[]) => void;
}

export function useQuestion({ onCard, onAsk, onFound }: QuestionListeners) {
  const [words, setWords] = useState('');
  const [hint, setHint] = useState(INVITATION);
  const [isThinking, setIsThinking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const recorder = useRef<Recorder | null>(null);
  const voice = useRef<Playback | null>(null);
  const isGone = useRef(false);

  function hush() {
    recorder.current?.cancel();
    voice.current?.stop();
  }
  const hushOnLeave = useEffectEvent(hush);
  useEffect(() => {
    isGone.current = false;
    return () => {
      isGone.current = true;
      hushOnLeave();
    };
  }, []);

  async function ask(typed: string) {
    const question = typed.trim();
    if (!question) return;
    onAsk();
    warmVoice();
    setIsThinking(true);
    setWords('');
    setHint('Thinking…');
    onCard({ kind: 'answer', question, answer: 'Thinking…' });
    try {
      const { answer, ids } = await postToBrok('/brok/brain/ask', { q: question }, brainAnswerSchema);
      if (isGone.current) return;
      onFound(ids);
      onCard({ kind: 'answer', question, answer });
      voice.current?.stop();
      voice.current = readAloud(answer);
    } catch (problem) {
      onCard({ kind: 'answer', question, answer: `I could not answer that just now. ${wordsOf(problem)}` });
    }
    setIsThinking(false);
    setHint(INVITATION);
  }

  async function hear() {
    if (recorder.current) return recorder.current.stop();
    setIsListening(true);
    setWords('');
    setHint('Listening…');
    try {
      const current = await listen({ onText: ({ text }) => setWords(text) });
      recorder.current = current;
      if (isGone.current) current.cancel();
      const said = await current.done;
      setHint(INVITATION);
      setWords(said ?? '');
      if (said) void ask(said);
    } catch (problem) {
      setHint(wordsOf(problem));
      setWords('');
    }
    recorder.current = null;
    setIsListening(false);
  }

  return { words, setWords, hint, isThinking, isListening, ask: () => void ask(words), hear, hush };
}
