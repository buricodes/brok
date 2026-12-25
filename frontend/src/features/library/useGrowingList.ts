import { useEffect, useRef, useState } from 'react';

const STEP = 60;
const LOOK_AHEAD = '900px';

export function useGrowingList(length: number, startsAgainWith: string) {
  const [grown, setGrown] = useState({ list: startsAgainWith, max: STEP });
  const end = useRef<HTMLDivElement>(null);
  if (grown.list !== startsAgainWith) setGrown({ list: startsAgainWith, max: STEP });
  const { max } = grown;
  const hasMore = length > max;
  useEffect(() => {
    if (!end.current || !hasMore) return;
    const watch = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) setGrown({ list: startsAgainWith, max: max + STEP });
      },
      { root: end.current.closest('#page'), rootMargin: LOOK_AHEAD },
    );
    watch.observe(end.current);
    return () => watch.disconnect();
  }, [hasMore, max, startsAgainWith]);
  return { max, end };
}
