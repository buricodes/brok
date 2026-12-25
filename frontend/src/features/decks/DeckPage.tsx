import { useEffect, useEffectEvent } from 'react';
import type { Deck } from '@shared/decks.ts';
import type { Page } from '@shared/pages.ts';
import { usePages } from '@/lib/usePages.ts';
import { DeckHeader, type ChooseFormat } from './DeckHeader.tsx';
import { Looks, Strip } from './SlideChoices.tsx';
import { Stage, usePresenting } from './Stage.tsx';
import { useDeck } from './useDeck.ts';
import { useDeckKeys } from './useDeckKeys.ts';

interface DeckPageProps {
  page: Page;
  deck: Deck;
  botName: string;
  isCovered: () => boolean;
  onBack: () => void;
  onAsk: (words: string) => void;
  onChooseFormat: ChooseFormat;
  onProblem: (problem: string) => void;
}

export function DeckPage({ page: opened, deck, botName, isCovered, onBack, ...rest }: DeckPageProps) {
  const { onAsk, onChooseFormat, onProblem } = rest;
  const { data } = usePages();
  const page = data?.list.find(({ id }) => id === opened.id) ?? opened;
  const open = useDeck(page.id, deck, { onGone: onBack, onProblem });
  const { slides, place, goTo } = open;
  const { stage, present } = usePresenting();
  useDeckKeys({ place, last: slides.length - 1, goTo, isCovered });
  const stand = useEffectEvent(open.stand);
  useEffect(() => {
    const change = () => stand();
    document.addEventListener('fullscreenchange', change);
    return () => document.removeEventListener('fullscreenchange', change);
  }, []);

  return (
    <section className="flex h-full min-h-0 flex-col px-16 pt-12 pb-16 text-option broad:px-28 broad:pt-16 broad:pb-22 [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-3 [&_button:focus-visible]:outline-pink-soft">
      <DeckHeader
        page={page}
        botName={botName}
        onBack={onBack}
        onAsk={() => onAsk(`On slide ${place + 1} of “${page.title}”: `)}
        onPresent={() => void present().catch((problem: Error) => onProblem(problem.message))}
        onChooseFormat={onChooseFormat}
        onProblem={onProblem}
      />
      <Stage stage={stage} deckId={page.id} deck={open} />
      {slides[place]?.note && (
        <p className="m-0 mx-auto mb-16 max-h-66 max-w-deck-note flex-none overflow-y-auto overscroll-contain text-center text-pretty whitespace-pre-line text-dim">
          {slides[place].note}
        </p>
      )}
      <div className="flex flex-none flex-col items-stretch justify-between gap-14 broad:flex-row broad:items-end broad:gap-28">
        <Strip deckId={page.id} deck={open} />
        <Looks deckId={page.id} deck={open} />
      </div>
    </section>
  );
}
