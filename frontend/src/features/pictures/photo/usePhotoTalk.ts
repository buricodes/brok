import { useMutation } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import {
  LONGEST_QUESTION,
  MOST_TURNS,
  photoAnswerSchema,
  type AskPhoto,
  type PhotoSpot,
  type PhotoTurn,
} from '@shared/photoAsk.ts';
import { callBrok } from '@/lib/api.ts';
import { wordsOf } from '@/lib/saving.ts';
import { photoCopy } from './photoCopy.ts';

const FIRST_QUESTIONS = ['What is this?', 'Where was this taken?', 'What does it say?'];
const PRESSED = 'What is this here?';
const PRESSED_SIZE = 0.24;

type Pressed = AskPhoto['at'];
interface Asked {
  question: string;
  at?: Pressed;
}

export function usePhotoTalk(address: string) {
  const [turns, setTurns] = useState<PhotoTurn[]>([]);
  const copy = useRef<Promise<string>>(null);
  const { mutate, data, variables, error, isPending } = useMutation({
    mutationFn: async ({ question, at }: Asked) => {
      copy.current ??= photoCopy(address);
      const picture = await copy.current.catch((problem: unknown) => {
        copy.current = null;
        throw problem;
      });
      return callBrok('ask-photo', { picture, question, at, before: turns }, photoAnswerSchema);
    },
    onSuccess: ({ answer }, { question }) => setTurns([...turns, { question, answer }].slice(-MOST_TURNS)),
  });

  const pressed = variables?.at;
  const waitingSpot: PhotoSpot | undefined = pressed && { ...pressed, size: PRESSED_SIZE };
  function ask(words: string, at?: Pressed) {
    const question = words.trim().slice(0, LONGEST_QUESTION);
    if (question && !isPending) mutate({ question, at });
  }
  return {
    ask,
    askAt: (at: Pressed) => ask(PRESSED, at),
    isAsking: isPending,
    question: variables?.question ?? '',
    answer: isPending ? undefined : data?.answer,
    problem: error ? wordsOf(error) : '',
    spot: isPending || error ? waitingSpot : data?.spot,
    suggestions: (!isPending && data?.next.length ? data.next : null) ?? FIRST_QUESTIONS,
  };
}
export type PhotoTalk = ReturnType<typeof usePhotoTalk>;
