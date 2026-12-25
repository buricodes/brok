import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn.ts';
import type { DrawingBridge, Picked } from './bridge.ts';

const LEAVE_MS = 260;
const DONE_MS = 900;

interface Glow extends Picked {
  id: number;
  isGone?: boolean;
}

export function PickedGlow({ mac }: { mac: DrawingBridge }) {
  const [glows, setGlows] = useState<Glow[]>([]);
  const latestId = useRef(0);

  useEffect(() => {
    const drop = (id: number, ms: number) =>
      setTimeout(() => setGlows(all => all.filter(glow => glow.id !== id)), ms);
    mac.onSelection(picked => {
      const old = latestId.current;
      setGlows(all => all.map(glow => (glow.done ? glow : { ...glow, isGone: true })));
      if (old) drop(old, LEAVE_MS);
      if (!picked) return;
      const id = ++latestId.current;
      setGlows(all => [...all, { ...picked, id }]);
      if (picked.done) drop(id, DONE_MS);
    });
  }, [mac]);

  return glows.map(({ id, x, y, w, h, done, isGone }) => (
    <div
      key={id}
      aria-hidden="true"
      className={cn('pickglow', done && 'done', isGone && 'gone')}
      style={{ left: x - 5, top: y - 4, width: w + 10, height: h + 8 }}
    >
      <i />
    </div>
  ));
}
