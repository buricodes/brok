import { useLayoutEffect, useRef, type ReactNode } from 'react';
import type { HangingLine } from './HangingStore.ts';

interface HangingLinesProps<About> {
  lines: HangingLine<About>[];
  className: string;
  onLaidOut: (line: HTMLElement) => void;
  children: (about: About) => ReactNode;
}

export function HangingLines<About>({ lines, children, ...rest }: HangingLinesProps<About>) {
  return lines.map(({ id, about, isLeaving }) => (
    <Line key={id} isLeaving={isLeaving} {...rest}>
      {children(about)}
    </Line>
  ));
}

interface LineProps {
  isLeaving: boolean;
  className: string;
  onLaidOut: (line: HTMLElement) => void;
  children: ReactNode;
}

function Line({ isLeaving, className, onLaidOut, children }: LineProps) {
  const line = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = line.current;
    if (!element) return;
    if (!isLeaving) onLaidOut(element);
    element.classList.toggle('on', !isLeaving);
  });
  return (
    <div ref={line} className={className}>
      {children}
    </div>
  );
}
