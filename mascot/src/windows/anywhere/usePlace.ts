import { useLayoutEffect, useRef } from 'react';
import type { Point } from './bridge.ts';

const EDGE = 12;
const LEFT_OF_POINTER = 20;
const UNDER_POINTER = 10;

export function usePlace<Kind extends HTMLElement>(at: Point) {
  const box = useRef<HTMLDivElement>(null);
  const content = useRef<Kind>(null);
  useLayoutEffect(() => {
    if (!box.current || !content.current) return;
    const { offsetWidth: width, offsetHeight: height } = content.current;
    const x = Math.max(EDGE, Math.min(innerWidth - width - EDGE, at.x - LEFT_OF_POINTER));
    const y = Math.max(EDGE, Math.min(innerHeight - height - EDGE, at.y + UNDER_POINTER));
    Object.assign(box.current.style, { left: `${x}px`, top: `${y}px` });
    content.current.style.transformOrigin = `${at.x - x}px ${at.y - y}px`;
  });
  return { box, content };
}
