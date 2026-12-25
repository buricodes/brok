import { useEffect, useLayoutEffect, useRef } from 'react';
import { useStore } from '@/lib/Store.ts';
import { mac } from '../bridge.ts';
import { HangingLines } from '../hanging/HangingLines.tsx';
import { BarWords } from './BarWords.tsx';
import { watchPower } from './power.ts';
import { topBar } from './TopBar.ts';

const TICK_MS = 1000;

function useBarEvents() {
  useEffect(() => {
    const letGo = () => (topBar.isHeld = false);
    const move = ({ clientX, clientY }: MouseEvent) => {
      const top = document.getElementById('drop')?.getBoundingClientRect().top ?? 0;
      if (topBar.isOpen) topBar.point(clientX, clientY - top);
    };
    addEventListener('pointerup', letGo);
    document.addEventListener('mousemove', move);
    const timer = setInterval(topBar.tick, TICK_MS);
    mac().onTopBar(topBar.take);
    mac().topBar('hello');
    void watchPower(topBar.setPower);
    return () => {
      removeEventListener('pointerup', letGo);
      document.removeEventListener('mousemove', move);
      clearInterval(timer);
    };
  }, []);
}

export function BarDrop() {
  const { lines, isShown } = useStore(topBar.hanging);
  const colours = useStore(topBar).bar.colours ?? [];
  const path = useRef<SVGPathElement>(null);
  const inside = useRef<HTMLDivElement>(null);
  const tint = useRef<HTMLDivElement>(null);
  const hang = useRef<HTMLDivElement>(null);
  useBarEvents();
  useLayoutEffect(() => {
    if (path.current && inside.current && tint.current && hang.current)
      topBar.parts = {
        path: path.current,
        inside: inside.current,
        tint: tint.current,
        hang: hang.current,
      };
  }, []);
  return (
    <div id="drop" data-on={isShown ? '1' : '0'}>
      <svg aria-hidden="true">
        <defs>
          <linearGradient id="barink" gradientUnits="userSpaceOnUse" x1="0" x2={innerWidth}>
            {colours.map((colour, place) => (
              <stop key={place} offset={(place + 0.5) / colours.length} stopColor={colour} />
            ))}
          </linearGradient>
        </defs>
        <path ref={path} fill={colours.length ? 'url(#barink)' : '#000'} />
      </svg>
      <div ref={inside} className="inside">
        <div ref={tint} className="tint">
          <i />
        </div>
        <div ref={hang} className="hang">
          <HangingLines lines={lines} className="ln tl" onLaidOut={topBar.onLaidOut}>
            {about => <BarWords about={about} />}
          </HangingLines>
        </div>
      </div>
    </div>
  );
}
