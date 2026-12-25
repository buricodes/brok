import { useLayoutEffect, useRef } from 'react';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';

export function useSmoothHeight() {
  const box = useRef<HTMLDivElement>(null);
  const height = useRef(0);
  useLayoutEffect(() => {
    const before = height.current;
    const now = box.current?.offsetHeight ?? 0;
    height.current = now;
    if (before && before !== now && !prefersLessMotion())
      box.current?.animate(
        [
          { height: `${before}px`, overflow: 'clip' },
          { height: `${now}px`, overflow: 'clip' },
        ],
        { duration: 260, easing: 'cubic-bezier(.2,0,0,1)' },
      );
  });
  return box;
}
