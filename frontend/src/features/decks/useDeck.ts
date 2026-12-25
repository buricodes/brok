import { useEffect, useEffectEvent, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { deckSchema, type Deck, type DeckLook, type SlideContent } from '@shared/decks.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';

type Motion = '' | 'next' | 'back' | 'changed';

interface Shown extends Deck {
  place: number;
  motion: Motion;
  changes: number;
}

const isSame = (one?: SlideContent, other?: SlideContent) => JSON.stringify(one) === JSON.stringify(other);

function afterChange(shown: Shown, deck: Deck): Shown {
  const changed = deck.slides.findIndex((slide, place) => !isSame(slide, shown.slides[place]));
  const place = Math.min(changed < 0 ? shown.place : changed, deck.slides.length - 1);
  return { ...deck, place, motion: 'changed', changes: shown.changes + 1 };
}

interface DeckEvents {
  onGone: () => void;
  onProblem: (problem: string) => void;
}

export function useDeck(id: string, opened: Deck, { onGone, onProblem }: DeckEvents) {
  const [shown, setShown] = useState<Shown>({ ...opened, place: 0, motion: '', changes: 0 });
  const { data, isError } = useQuery({
    queryKey: ['deck', id],
    queryFn: () => callBrok('deck', { id }, deckSchema),
    initialData: opened,
    staleTime: Infinity,
    gcTime: 0,
  });

  const take = useEffectEvent((deck: Deck) => {
    if (deck.v === shown.v && deck.look === shown.look) return;
    setShown(now => afterChange(now, deck));
  });
  useEffect(() => queueMicrotask(() => take(data)), [data]);
  const leave = useEffectEvent(onGone);
  useEffect(() => {
    if (isError) leave();
  }, [isError]);

  function goTo(place: number) {
    if (place === shown.place || !shown.slides[place]) return;
    setShown({ ...shown, place, motion: place > shown.place ? 'next' : 'back' });
  }

  async function chooseLook(look: DeckLook) {
    const before = shown.look;
    if (look === before) return;
    setShown({ ...shown, look, motion: 'changed' });
    try {
      await callBrok('deck-look', { id, look }, doneSchema);
    } catch (problem) {
      setShown(now => ({ ...now, look: before }));
      onProblem(wordsOf(problem));
    }
  }

  const stand = () => setShown(now => ({ ...now, motion: '' }));
  return { ...shown, goTo, chooseLook, stand };
}
export type OpenDeck = ReturnType<typeof useDeck>;
