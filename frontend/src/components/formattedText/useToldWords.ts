import { useEffect, useRef, useState } from 'react';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';

const TOLD_MS = 1800;
const COME_IN = [
  { opacity: 0, transform: 'translateY(4px)' },
  { opacity: 1, transform: 'none' },
];

export function useToldWords(usual: string) {
  const button = useRef<HTMLButtonElement>(null);
  const [told, setTold] = useState<{ words: string } | null>(null);
  const [hasTold, setHasTold] = useState(false);

  useEffect(() => {
    if (!told) return;
    const timer = setTimeout(() => setTold(null), TOLD_MS);
    return () => clearTimeout(timer);
  }, [told]);

  function tell(words: string) {
    setTold({ words });
    setHasTold(true);
    if (!prefersLessMotion())
      button.current?.animate(COME_IN, { duration: 200, easing: 'cubic-bezier(.23,1,.32,1)' });
  }

  return {
    tell,
    marks: {
      ref: button,
      'aria-live': hasTold ? ('polite' as const) : undefined,
      children: told?.words ?? usual,
    },
  };
}
