import type { DragEvent, KeyboardEvent, ReactNode } from 'react';
import { cn } from '@/lib/cn.ts';
import type { FileThing } from '../composer.ts';
import type { Things } from './Things.ts';

const MOVED = 'application/x-brok-tile';
const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };

interface MovableTileProps {
  file: FileThing;
  things: Things;
  children: ReactNode;
}

export function MovableTile({ file: { id, name, pasted }, things, children }: MovableTileProps) {
  function pressKey(event: KeyboardEvent) {
    const step = STEPS[event.key];
    if (!step || !event.altKey) return;
    event.preventDefault();
    things.move(id, step);
  }
  function drop(event: DragEvent) {
    event.stopPropagation();
    event.preventDefault();
    const moved = Number(event.dataTransfer.getData(MOVED));
    if (moved) things.moveTo(moved, id);
  }
  return (
    <div
      role="group"
      aria-label={`${name}, move with Option and the arrow keys`}
      draggable
      onDragStart={({ dataTransfer }) => {
        dataTransfer.clearData();
        dataTransfer.setData(MOVED, String(id));
        dataTransfer.effectAllowed = 'move';
      }}
      onDrop={drop}
      onKeyDown={pressKey}
      className={cn('max-w-full', pasted && 'basis-full')}
    >
      {children}
    </div>
  );
}
