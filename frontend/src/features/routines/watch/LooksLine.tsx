import { useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn.ts';

const NEVER = -1;
const CHANGED = 1;
const LOOKS: Record<number, string> = {
  [NEVER]: 'h-7',
  [CHANGED]: 'h-20 bg-pink-mid',
  2: 'h-3 bg-amber',
};

interface LooksLineProps {
  marks: number[];
  lastAt: number;
  isLooking: boolean;
  isPaused: boolean;
}

export function LooksLine({ marks, lastAt, isLooking, isPaused }: LooksLineProps) {
  const [firstSeen] = useState(lastAt);
  const changes = marks.filter(mark => mark === CHANGED).length;
  return (
    <LooksBase label={`${changes} changes in the last 24 hours`} isLooking={isLooking} isPaused={isPaused}>
      {marks.map((mark, place) => {
        const isLast = place === marks.length - 1;
        return (
          <i
            key={isLast ? `last ${lastAt}` : place}
            className={cn(
              'max-w-2 flex-1 origin-bottom rounded-hair',
              LOOKS[mark] ?? 'h-7 bg-bar',
              isLast && lastAt !== firstSeen && 'animate-sprout-last',
            )}
          />
        );
      })}
    </LooksBase>
  );
}

interface LooksBaseProps {
  label?: string;
  isLooking: boolean;
  isPaused?: boolean;
  isShort?: boolean;
  children?: ReactNode;
}

export function LooksBase({ label, isLooking, isPaused, isShort, children }: LooksBaseProps) {
  return (
    <span
      role={label && 'img'}
      aria-label={label}
      aria-hidden={!label || undefined}
      className={cn(
        'relative h-26 items-end gap-2 border-b border-memory-apps pb-2',
        'after:absolute after:bottom-1 after:left-0 after:h-24 after:w-2 after:rounded-line after:bg-white after:opacity-0 after:shadow-scan',
        isPaused && 'opacity-45',
        isLooking && 'motion-safe:after:animate-scan',
        isShort ? 'flex w-140' : 'ample:flex max-ample:[display:none]',
      )}
    >
      {children}
    </span>
  );
}
