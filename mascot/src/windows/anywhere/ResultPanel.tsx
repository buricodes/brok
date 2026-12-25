import { useEffect, useRef } from 'react';
import { cn } from '@/lib/cn.ts';
import { tellMac, type ResultShown } from './bridge.ts';
import { usePlace } from './usePlace.ts';

const MOST_MOVING_PARTS = 400;
const LONGEST_WAIT_MS = 420;

interface ResultPanelProps {
  result: ResultShown;
  isLeaving: boolean;
  onLeave: () => void;
}

export function ResultPanel({ result: { title, text, at }, isLeaving, onLeave }: ResultPanelProps) {
  const { box, content } = usePlace<HTMLDivElement>(at);
  const copy = useRef<HTMLButtonElement>(null);
  useEffect(() => copy.current?.focus({ focusVisible: false } as FocusOptions), []);
  return (
    <div ref={box} className="anywhere">
      <div ref={content} role="dialog" aria-label={title} className={cn('panel', isLeaving && 'leave')}>
        <h1>{title}</h1>
        <div className="text">
          <ArrivingWords text={text} />
        </div>
        <div className="acts">
          <button ref={copy} type="button" className="main" onClick={() => tellMac('copy', text)}>
            Copy
          </button>
          <button type="button" onClick={onLeave}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function ArrivingWords({ text }: { text: string }) {
  const parts = text.split(/(\s+)/);
  if (parts.length > MOST_MOVING_PARTS) return text;
  return parts.map((part, index) => {
    if (!part.trim()) return part;
    const wait = Math.round(Math.min(LONGEST_WAIT_MS, 40 * Math.sqrt(index)));
    return (
      <span key={index} style={{ animationDelay: `${wait}ms` }}>
        {part}
      </span>
    );
  });
}
