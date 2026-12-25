import { useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react';
import { Button } from '@/components/Button.tsx';
import { comeIn, SPRING } from './motion/play.ts';

const SHOWN_MS = 6000;

interface UndoProps {
  onUndo: () => void;
  onGone: () => void;
}

export function Undo({ onUndo, onGone }: UndoProps) {
  const box = useRef<HTMLDivElement>(null);
  const leave = useEffectEvent(onGone);
  useLayoutEffect(() => {
    comeIn(box.current, 'translateY(40px) scale(.9)', { duration: 700, easing: SPRING });
  }, []);
  useEffect(() => {
    const timer = setTimeout(leave, SHOWN_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div
      ref={box}
      role="status"
      className="absolute bottom-24 left-1/2 z-7 flex min-h-46 -translate-x-1/2 items-center gap-8 rounded-menu bg-undo py-7 ps-16 pe-8 whitespace-nowrap shadow-undo"
    >
      <span>Moved to Done</span>
      <Button look="quiet" onClick={onUndo}>
        Undo
      </Button>
    </div>
  );
}
