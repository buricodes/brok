import { useState } from 'react';
import { wordsOf } from '@/lib/saving.ts';
import type { Question } from './ViewerFooter.tsx';

export function useQuestion(onProblem: (words: string) => void) {
  const [question, setQuestion] = useState<Question | null>(null);
  async function answer(isYes: boolean) {
    setQuestion(null);
    if (!isYes) return;
    try {
      await question?.run();
    } catch (problem) {
      onProblem(wordsOf(problem));
    }
  }
  return { question, setQuestion, answer };
}
