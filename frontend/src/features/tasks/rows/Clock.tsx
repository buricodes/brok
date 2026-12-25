import { useEffect, useState } from 'react';
import { timeSince } from '../words.ts';

export function Clock({ since }: { since: number }) {
  const [words, setWords] = useState(() => timeSince(since));
  useEffect(() => {
    const ticking = setInterval(() => {
      if (!document.hidden) setWords(timeSince(since));
    }, 1000);
    return () => clearInterval(ticking);
  }, [since]);
  return <span className="tabular-nums">{words}</span>;
}
