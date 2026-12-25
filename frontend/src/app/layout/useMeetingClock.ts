import { useEffect, useState } from 'react';
import { useStore } from '@/lib/Store.ts';
import { meetings } from '../state/meetings.ts';

const TICK_MS = 500;

export function useMeetingClock() {
  const { live } = useStore(meetings);
  const isLive = !!live;
  const [, tick] = useState(0);
  useEffect(() => {
    if (!isLive) return;
    const ticking = setInterval(() => tick(count => count + 1), TICK_MS);
    return () => clearInterval(ticking);
  }, [isLive]);
  return live && { clock: meetings.clock(), isPaused: live.paused };
}
