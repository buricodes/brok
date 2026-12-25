import { useState } from 'react';

const SHOWN_MS = 1400;

export function useBriefly() {
  const [isShown, setIsShown] = useState(false);
  function show() {
    setIsShown(true);
    setTimeout(() => setIsShown(false), SHOWN_MS);
  }
  return [isShown, show] as const;
}
