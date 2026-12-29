import { useEffect, useRef } from 'react';
import { cn } from '@/lib/cn.ts';
import { mascots, type MascotWish } from '@/lib/mascots/index.ts';

interface MascotProps {
  wish: MascotWish;
  className?: string;
}

export function Mascot({ wish, className }: MascotProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(wish);
  useEffect(() => (canvas.current ? mascots().add(canvas.current, latest.current) : undefined), []);
  const { key, color, shape, mood, lid, isStill } = wish;
  useEffect(() => {
    latest.current = { key, color, shape, mood, lid, isStill };
    if (canvas.current) mascots().change(canvas.current, latest.current);
  }, [key, color, shape, mood, lid, isStill]);
  return (
    <canvas
      ref={canvas}
      className={cn('pointer-events-none absolute -inset-1/5 block size-7/5', className)}
    />
  );
}
