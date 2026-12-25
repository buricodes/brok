import { useEffect } from 'react';

export function useCancelKey(isDictating: boolean, cancel: () => void) {
  useEffect(() => {
    if (!isDictating) return;
    const listen = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      cancel();
    };
    window.addEventListener('keydown', listen, true);
    return () => window.removeEventListener('keydown', listen, true);
  }, [isDictating, cancel]);
}
