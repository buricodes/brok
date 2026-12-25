import { useLayoutEffect, useRef } from 'react';
import { cn } from '@/lib/cn.ts';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import { tellMac, type PillShown } from './bridge.ts';
import { BrokFace } from './BrokFace.tsx';
import { DoneTick } from './DoneTick.tsx';
import { usePlace } from './usePlace.ts';
import { useStay } from './useStay.ts';

const LOOKS = { busy: 'busy', done: 'done', bad: 'wrong' };
const UNDO_MS = 6000;
const TROUBLE_MS = 4500;
const DONE_MS = 2000;

function stayOf({ state, undo }: PillShown) {
  if (state === 'busy') return null;
  if (undo) return UNDO_MS;
  return state === 'bad' ? TROUBLE_MS : DONE_MS;
}

interface StatusPillProps {
  pill: PillShown;
  isSwap: boolean;
  isLeaving: boolean;
  onLeave: () => void;
}

export function StatusPill({ pill, isSwap, isLeaving, onLeave }: StatusPillProps) {
  const { view, state, text, undo, at } = pill;
  const { box, content } = usePlace<HTMLDivElement>(at);
  const hover = useStay(view, stayOf(pill), onLeave);
  const width = useRef(0);

  useLayoutEffect(() => {
    const element = content.current;
    if (!element) return;
    const before = width.current;
    width.current = element.offsetWidth;
    if (!before || prefersLessMotion()) return;
    element.animate([{ width: `${before}px` }, { width: `${width.current}px` }], {
      duration: 260,
      easing: 'cubic-bezier(.23,1,.32,1)',
    });
  }, [view, content]);

  return (
    <div ref={box} className="anywhere">
      <div
        ref={content}
        role="status"
        className={cn('pill', LOOKS[state], isSwap && 'swap', isLeaving && 'leave')}
        {...hover}
      >
        <span key={`face ${view}`} className="f">
          <BrokFace />
          {state === 'done' && <DoneTick />}
        </span>
        <span key={view} className={cn('say', state === 'bad' && 'bad')}>
          {text}
        </span>
        {undo && (
          <button type="button" onClick={() => tellMac('undo')}>
            Put it back
          </button>
        )}
      </div>
    </div>
  );
}
