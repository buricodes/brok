import { useRef, type MouseEvent, type RefObject } from 'react';
import { cn } from '@/lib/cn.ts';
import { Slide } from '@/components/Slide.tsx';
import type { OpenDeck } from './useDeck.ts';
import { useStageWidth } from './useStageWidth.ts';

const BACK_SHARE = 0.3;
const MOTIONS = {
  '': '',
  next: 'motion-safe:animate-slide-next',
  back: 'motion-safe:animate-slide-back',
  changed: 'motion-safe:animate-slide-changed',
};

export function usePresenting() {
  const stage = useRef<HTMLDivElement>(null);
  async function present() {
    await stage.current?.requestFullscreen();
    stage.current?.focus({ focusVisible: false });
  }
  return { stage, present };
}

interface StageProps {
  stage: RefObject<HTMLDivElement | null>;
  deckId: string;
  deck: OpenDeck;
}

export function Stage({ stage, deckId, deck }: StageProps) {
  const { slides, place, look, motion, changes, goTo } = deck;
  const name = `${place}${look}${changes}`;
  const width = useStageWidth(stage, name) ?? '100%';
  const slide = slides[place];

  function move(event: MouseEvent) {
    if (!document.fullscreenElement) return;
    goTo(place + (event.clientX < innerWidth * BACK_SHARE ? -1 : 1));
  }

  return (
    <div className="my-16 grid min-h-120 flex-1 place-items-center overflow-hidden">
      <div
        ref={stage}
        tabIndex={-1}
        aria-live="polite"
        aria-label={`Slide ${place + 1} of ${slides.length}`}
        onClick={move}
        style={{ width }}
        className="grid place-items-center outline-0 [&:fullscreen]:cursor-none [&:fullscreen]:bg-black [&:fullscreen>*]:rounded-none"
      >
        <div key={name} style={{ width }} className={cn('rounded-segment', MOTIONS[motion])}>
          {slide && <Slide slide={slide} place={place} look={look} deckId={deckId} />}
        </div>
      </div>
    </div>
  );
}
