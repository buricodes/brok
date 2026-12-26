import { useEffect, useRef, useState } from 'react';
import { prefersLessMotion } from './prefersLessMotion.ts';

const COUNT_MS = 320;

export function useCounted(target: number) {
  const [shown, setShown] = useState(target);
  const latest = useRef(target);
  useEffect(() => {
    const from = latest.current;
    let startedAt = 0;
    const isCalm = prefersLessMotion();
    let frame = requestAnimationFrame(function step(time) {
      startedAt ||= time;
      const passed = isCalm ? 1 : Math.min(1, (time - startedAt) / COUNT_MS);
      latest.current = passed === 1 ? target : from + (target - from) * (1 - (1 - passed) ** 3);
      setShown(latest.current);
      if (passed < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return shown;
}
