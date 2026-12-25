import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import type { Side, Sound } from './sound.ts';
import { rowAt } from './stageLayout.ts';
import type { Drags } from './threads/animateThreads.ts';

const LEAST_MOVE = 6;
const CLICK_AFTER_DRAG_MS = 300;

interface DragOptions {
  sound: Sound | null;
  stage: RefObject<HTMLElement | null>;
  drags: Drags;
  onChoose: (side: Side, name: string) => void;
}
export interface DraggedOver {
  side: Side;
  row: number;
}

export function useDeviceDrag({ sound, stage, drags, onChoose }: DragOptions) {
  const [over, setOver] = useState<DraggedOver | null>(null);
  const droppedAt = useRef(0);
  const listening = useRef<AbortController>(null);
  useEffect(() => () => listening.current?.abort(), []);

  function grab(side: Side, event: PointerEvent) {
    const box = stage.current?.getBoundingClientRect();
    if (event.button || !sound || !box) return;
    const start = { x: event.clientX, y: event.clientY };
    const listener = (listening.current = new AbortController());
    const { signal } = listener;

    function move({ clientX, clientY }: MouseEvent) {
      const moved = Math.hypot(clientX - start.x, clientY - start.y);
      if (!box || !sound || (!drags[side] && moved < LEAST_MOVE)) return;
      drags[side] = { x: clientX - box.left, y: clientY - box.top };
      const row = rowAt(sound, side, clientY - box.top);
      setOver(last => (last?.row === row && last.side === side ? last : { side, row }));
    }
    function drop(name?: string) {
      listener.abort();
      if (!drags[side]) return;
      drags[side] = null;
      droppedAt.current = Date.now();
      setOver(null);
      if (name) onChoose(side, name);
    }
    addEventListener('pointermove', move, { signal });
    addEventListener(
      'pointerup',
      ({ clientY }) => drop(sound[side][rowAt(sound, side, clientY - box.top)]?.name),
      { signal },
    );
    addEventListener('pointercancel', () => drop(), { signal });
  }

  const wasJustDropped = () => Date.now() - droppedAt.current <= CLICK_AFTER_DRAG_MS;
  return { over, grab, wasJustDropped };
}
export type DeviceDrag = ReturnType<typeof useDeviceDrag>;
