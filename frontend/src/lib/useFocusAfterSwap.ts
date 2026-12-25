import { useLayoutEffect, useRef } from 'react';

export function useFocusAfterSwap(state: unknown) {
  const box = useRef<HTMLDivElement>(null);
  const wasPressed = useRef(false);
  useLayoutEffect(() => {
    if (wasPressed.current) box.current?.querySelector('button')?.focus({ preventScroll: true });
    wasPressed.current = false;
  }, [state]);
  return { ref: box, onClick: () => (wasPressed.current = true) };
}
