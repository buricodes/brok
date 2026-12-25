import { useState } from 'react';
import { wordsOf } from '@/lib/saving.ts';
import { useTools } from './tools.ts';

export function useJob() {
  const { onNotice } = useTools();
  const [isBusy, setIsBusy] = useState(false);

  async function run(job: () => Promise<unknown>) {
    setIsBusy(true);
    try {
      await job();
    } catch (problem) {
      onNotice(wordsOf(problem));
    } finally {
      setIsBusy(false);
    }
  }
  return { isBusy, run };
}
