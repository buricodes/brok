import { useEffect, useRef, useState } from 'react';
import { useKeptState } from '@/lib/useKeptState.ts';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';

const SWEEP_MS = 650;
type Shares = Record<string, number>;

export function useMovedAway() {
  const [moved, setMoved] = useKeptState<Record<string, boolean>>('usage.moved', {});
  const [shares, setShares] = useState<Shares>(() =>
    Object.fromEntries(Object.entries(moved).map(([id, isMoved]) => [id, Number(isMoved)])),
  );
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  function toggle(id: string) {
    const next = { ...moved, [id]: !moved[id] };
    setMoved(next);
    const from = shares;
    const startedAt = performance.now();
    const isCalm = prefersLessMotion();
    cancelAnimationFrame(frame.current);
    function step(time: number) {
      const passed = isCalm ? 1 : Math.min(1, Math.max(0, (time - startedAt) / SWEEP_MS));
      const eased = 1 - (1 - passed) ** 4;
      const shareOf = (bot: string, isMoved: boolean) => {
        const start = from[bot] ?? 0;
        return start + (Number(isMoved) - start) * eased;
      };
      setShares(Object.fromEntries(Object.entries(next).map(([bot, is]) => [bot, shareOf(bot, is)])));
      if (passed < 1) frame.current = requestAnimationFrame(step);
    }
    frame.current = requestAnimationFrame(step);
  }

  return { moved, shares, toggle };
}
