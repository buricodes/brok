import { useEffect, useEffectEvent, useState } from 'react';
import { tellMac } from './bridge.ts';

export function useStay(turn: number, ms: number | null, onLeave: () => void) {
  const [isInside, setIsInside] = useState(false);
  const leave = useEffectEvent(onLeave);
  useEffect(() => {
    if (ms === null || isInside) return;
    const timer = setTimeout(() => leave(), ms);
    return () => clearTimeout(timer);
  }, [turn, ms, isInside]);
  const point = (inside: boolean) => () => {
    setIsInside(inside);
    tellMac('over', inside);
  };
  return { onPointerEnter: point(true), onPointerLeave: point(false) };
}
