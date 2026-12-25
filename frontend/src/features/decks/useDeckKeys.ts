import { useEffect, useEffectEvent } from 'react';

const STEPS: Record<string, number> = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 };
const FULL_STEPS: Record<string, number> = { ...STEPS, ' ': 1, Enter: 1 };

interface DeckKeys {
  place: number;
  last: number;
  goTo: (place: number) => void;
  isCovered: () => boolean;
}

export function useDeckKeys({ place, last, goTo, isCovered }: DeckKeys) {
  const press = useEffectEvent((event: KeyboardEvent) => {
    const isTyping = event.target instanceof Element && event.target.matches('input, textarea');
    if (event.metaKey || event.ctrlKey || event.altKey || isTyping || isCovered()) return;
    const step = (document.fullscreenElement ? FULL_STEPS : STEPS)[event.key];
    const next = step ? place + step : { Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    goTo(next);
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => press(event);
    document.addEventListener('keydown', listen);
    return () => document.removeEventListener('keydown', listen);
  }, []);
}
