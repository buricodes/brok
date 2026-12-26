import { useLayoutEffect, useRef } from 'react';
import { followGrowth } from '@/lib/chatScroll.ts';
import { CodeBox } from '../CodeBox.tsx';
import { FinishedDrawing } from './FinishedDrawing.tsx';
import { useDrawing } from './useDrawing.ts';

interface DrawingProps {
  source: string;
  isWhole: boolean;
}

export function Drawing({ source, isWhole }: DrawingProps) {
  const { drawn, inkOnce } = useDrawing(source, isWhole);
  const box = useRef<HTMLDivElement>(null);
  const height = useRef(0);
  useLayoutEffect(() => {
    const now = box.current?.offsetHeight ?? 0;
    if (height.current) followGrowth(now - height.current);
    height.current = now;
  }, [drawn]);
  return (
    <div ref={box} data-drawing="" data-night="" className="mt-8 mb-12 max-w-full min-w-0">
      {!drawn && (
        <div className="grid min-h-120 place-items-center text-small leading-[inherit] text-text-soft">
          <span className="animate-drawing motion-reduce:animate-none">Drawing…</span>
        </div>
      )}
      {drawn?.isBroken === false && (
        <FinishedDrawing picture={drawn.picture} source={source} onShown={inkOnce} />
      )}
      {drawn?.isBroken && (
        <>
          <CodeBox info="mermaid Drawing" source={source} />
          <p className="text-action leading-[inherit] text-text-soft">
            This drawing has a mistake in it, so here is its text. Ask for it again to get it fixed.
          </p>
        </>
      )}
    </div>
  );
}
