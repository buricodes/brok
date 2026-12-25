import { useLayoutEffect, useRef } from 'react';
import { useStore } from '@/lib/Store.ts';
import { HangingLines } from '../hanging/HangingLines.tsx';
import { openPeek } from './openPeek.ts';
import { peek } from './Peek.ts';
import { PeekWords } from './PeekWords.tsx';

export function PeekDip() {
  const { lines, isShown } = useStore(peek);
  const path = useRef<SVGPathElement>(null);
  const inside = useRef<HTMLDivElement>(null);
  const tint = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (path.current && inside.current && tint.current)
      peek.parts = { path: path.current, inside: inside.current, tint: tint.current };
  }, []);
  return (
    <div id="dip" data-on={isShown ? '1' : '0'} onClick={() => peek.key && openPeek(peek.key)}>
      <svg aria-hidden="true">
        <path ref={path} fill="#000" />
      </svg>
      <div ref={inside} className="inside">
        <div ref={tint} className="tint">
          <i />
        </div>
        <div className="hang">
          <HangingLines lines={lines} className="ln" onLaidOut={peek.onLaidOut}>
            {about => <PeekWords about={about} />}
          </HangingLines>
        </div>
      </div>
    </div>
  );
}
