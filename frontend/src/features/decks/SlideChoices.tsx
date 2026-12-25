import { useLayoutEffect, useRef, type ComponentProps } from 'react';
import { DECK_LOOKS } from '@shared/decks.ts';
import { cn } from '@/lib/cn.ts';
import { LOOKS } from '@shared/deckDrawing/index.ts';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import { Slide } from '@/components/Slide.tsx';
import type { OpenDeck } from './useDeck.ts';

interface ChoicesProps {
  deckId: string;
  deck: OpenDeck;
}

function SmallSlide({ isChosen, className, ...rest }: ComponentProps<'button'> & { isChosen: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={isChosen}
      className={cn(
        'small-slide-motion flex-none rounded-small',
        isChosen ? 'opacity-100 shadow-chosen-slide' : 'opacity-55 hover:opacity-100',
        className,
      )}
      {...rest}
    />
  );
}

function showChosen(strip: HTMLElement | null) {
  const chosen = strip?.querySelector<HTMLElement>('[aria-pressed="true"]');
  if (!strip || !chosen) return;
  const { offsetLeft: start, offsetWidth: width } = chosen;
  const isInView = start >= strip.scrollLeft && start + width <= strip.scrollLeft + strip.clientWidth;
  if (isInView) return;
  const left = start - strip.clientWidth / 2 + width / 2;
  strip.scrollTo({ left, behavior: prefersLessMotion() ? 'instant' : 'smooth' });
}

export function Strip({ deckId, deck }: ChoicesProps) {
  const { slides, place, look, goTo } = deck;
  const strip = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => showChosen(strip.current), [place, slides]);
  return (
    <div
      ref={strip}
      role="group"
      aria-label="Slides"
      className="-m-4 flex min-w-0 gap-10 overflow-x-auto overscroll-contain mask-r-from-[calc(100%-26px)] mask-r-to-100% p-4 pe-26 [scrollbar-width:none]"
    >
      {slides.map((slide, at) => (
        <SmallSlide
          key={at}
          isChosen={at === place}
          aria-label={`Slide ${at + 1}: ${slide.title || slide.quote}`}
          onClick={() => goTo(at)}
          className="w-84 broad:w-112"
        >
          <Slide slide={slide} place={at} look={look} deckId={deckId} />
        </SmallSlide>
      ))}
    </div>
  );
}

export function Looks({ deckId, deck }: ChoicesProps) {
  const [first] = deck.slides;
  return (
    <div className="flex-none">
      <p className="m-0 mb-8 text-action leading-20 text-axis">{`Look: ${LOOKS[deck.look].name}`}</p>
      <div role="group" aria-label="Look" className="flex gap-10">
        {DECK_LOOKS.map(look => (
          <SmallSlide
            key={look}
            isChosen={look === deck.look}
            aria-label={LOOKS[look].name}
            title={LOOKS[look].name}
            onClick={() => void deck.chooseLook(look)}
            className="w-70 broad:w-84"
          >
            {first && <Slide slide={first} place={0} look={look} deckId={deckId} />}
          </SmallSlide>
        ))}
      </div>
    </div>
  );
}
