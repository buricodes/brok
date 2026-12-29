import { useEffect, useRef, useState } from 'react';
import type { DrawingBridge, PointerMood, PointerSpot } from './bridge.ts';
import type { PointerFrame } from './PointerMotion.ts';
import { PointerScene } from './PointerScene.ts';

const STROKES = ['far', 'near', 'close'];
const WORDS: Partial<Record<PointerMood, string>> = {
  type: 'Typing',
  read: 'Reading',
  ask: 'Needs your okay',
  done: 'Done',
};
const wordsFor = ({ mood = 'move', label }: PointerSpot) => label || WORDS[mood] || '';

export function BrokPointer({ mac }: { mac: DrawingBridge }) {
  const [spot, setSpot] = useState<PointerSpot | null>(null);
  const [isShown, setIsShown] = useState(false);
  const place = useRef<HTMLDivElement>(null);
  const arrow = useRef<SVGSVGElement>(null);
  const ink = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const paint = ({ x, y, tilt, scale, trail, splash, splashShare }: PointerFrame) => {
      if (place.current) place.current.style.transform = `translate(${x}px, ${y}px)`;
      if (arrow.current) arrow.current.style.transform = `rotate(${tilt}deg) scale(${scale})`;
      const lines = [...(ink.current?.children ?? [])];
      [...trail, splash].forEach((path, line) => lines[line]?.setAttribute('d', path));
      lines.at(-1)?.setAttribute('opacity', String(1 - splashShare * 0.7));
    };
    const onSpot = (next: PointerSpot) => {
      setSpot(next);
      setIsShown(true);
    };
    const scene = new PointerScene({ paint, onSpot, onLeave: () => setIsShown(false) });
    scene.follow(mac);
    return () => scene.stop();
  }, [mac]);

  return (
    <div id="brok-pointer" data-on={isShown ? '1' : '0'} data-mood={spot?.mood} aria-hidden="true">
      <svg ref={ink} className="trail">
        {STROKES.map(stroke => (
          <path key={stroke} className={stroke} />
        ))}
        <path className="splash" />
      </svg>
      <div ref={place} id="pointer">
        <svg ref={arrow} width="30" height="32" viewBox="0 0 30 32">
          <path d="M3 2.5 25.5 11c2 .8 2 3.2 0 3.9l-7.8 2.7c-.8.3-1.3.8-1.6 1.6l-2.7 7.6c-.7 2-3.1 2-3.9 0L1.2 4.3C.8 3.2 1.9 2.1 3 2.5Z" />
        </svg>
        <span className="tag">{spot ? wordsFor(spot) : ''}</span>
      </div>
    </div>
  );
}
