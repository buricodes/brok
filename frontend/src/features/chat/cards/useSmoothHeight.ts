import { useLayoutEffect, useRef } from 'react';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';

const GLIDE = { duration: 260, easing: 'cubic-bezier(.2,0,0,1)' };

export function useSmoothHeight() {
  const card = useRef<HTMLDivElement>(null);
  const natural = useRef(0);
  const glide = useRef<Animation>(null);
  useLayoutEffect(() => {
    const element = card.current;
    if (!element) return;
    const isGliding = glide.current?.playState === 'running';
    const before = isGliding ? element.offsetHeight : natural.current;
    glide.current?.cancel();
    natural.current = element.offsetHeight;
    if (!before || before === natural.current || prefersLessMotion()) return;
    glide.current = element.animate([{ height: `${before}px` }, { height: `${natural.current}px` }], GLIDE);
  });
  return card;
}
