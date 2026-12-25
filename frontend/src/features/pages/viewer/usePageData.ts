import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { pageDataSchema, type Page, type PageData } from '@shared/pages.ts';
import { callBrok } from '@/lib/api.ts';
import { wordsOf } from '@/lib/saving.ts';

const LOOK_AGAIN_MS = 20_000;
const MINUTE = 60_000;
const USUAL_MINUTES = 5;

interface PageDataEvents {
  onData: (data: PageData) => void;
  onProblem: (problem: string) => void;
}

export function usePageData(page: Page, { onData, onProblem }: PageDataEvents) {
  const [data, setData] = useState<PageData>({});
  const [, setTick] = useState(0);
  const isReading = useRef(false);
  const readAt = useRef(0);

  async function read(force: boolean) {
    if (!page.sources.length || isReading.current) return;
    isReading.current = true;
    try {
      const answer = await callBrok('page-data', { id: page.id, force }, pageDataSchema);
      setData(answer.data);
      onData(answer.data);
    } catch (problem) {
      if (force) onProblem(wordsOf(problem));
    }
    isReading.current = false;
    readAt.current = Date.now();
  }

  const start = useEffectEvent(() => void read(false));
  useEffect(() => queueMicrotask(() => start()), [page.v]);

  const lookAgain = useEffectEvent(() => {
    setTick(ticks => ticks + 1);
    const isDue = Date.now() - readAt.current > (page.every || USUAL_MINUTES) * MINUTE;
    if (document.visibilityState === 'visible' && readAt.current && isDue) void read(true);
  });
  useEffect(() => {
    const clock = setInterval(() => lookAgain(), LOOK_AGAIN_MS);
    return () => clearInterval(clock);
  }, []);

  return { data, readAgain: () => void read(true) };
}
