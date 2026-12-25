import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { play } from '../motion/play.ts';

const ROLL_UP = [
  { opacity: 0, transform: 'translateY(60%)' },
  { opacity: 1, transform: 'none' },
];

export function Rolling({ children }: { children: ReactNode }) {
  const box = useRef<HTMLSpanElement>(null);
  const shown = useRef<string | null>(null);
  useLayoutEffect(() => {
    const words = box.current?.textContent ?? '';
    if (shown.current !== null && shown.current !== words) play(box.current, ROLL_UP, { duration: 300 });
    shown.current = words;
  });
  return (
    <span ref={box} className="inline-block">
      {children}
    </span>
  );
}
