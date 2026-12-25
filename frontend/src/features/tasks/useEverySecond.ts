import { useEffect, useEffectEvent, useState } from 'react';

export const isAwake = () => !document.hidden && document.hasFocus();

export function useEverySecond(onSecond: (count: number) => void) {
  const [isPaused, setIsPaused] = useState(false);
  const pass = useEffectEvent(onSecond);
  useEffect(() => {
    let count = 0;
    const ticking = setInterval(() => {
      setIsPaused(!isAwake());
      if (!document.hidden) pass(++count);
    }, 1000);
    return () => clearInterval(ticking);
  }, []);
  return isPaused;
}
