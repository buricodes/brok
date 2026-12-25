import { useEffect, useState, type RefObject } from 'react';
import { readSelection, sideOf, type Picked, type PickedTools } from './selection.ts';

export interface Shown extends Picked {
  side: 'above' | 'below';
  canPost: boolean;
}

export const letGo = () => getSelection()?.removeAllRanges();

export function usePicked(tools: PickedTools, bar: RefObject<HTMLElement | null>) {
  const [shown, setShown] = useState<Shown | null>(null);

  useEffect(() => {
    const chat = document.getElementById('chat');
    let isPressed = false;
    let isHeld = false;
    let frame = 0;
    const show = (next: Shown | null) => {
      isHeld = !!next;
      setShown(next);
    };
    function look() {
      if (isPressed || !chat) return;
      const picked = readSelection(tools);
      const side = picked && sideOf(picked, chat.getBoundingClientRect());
      show(
        picked && side ? { ...picked, side, canPost: !!picked.rowId && tools.canPost(picked.rowId) } : null,
      );
    }
    const lookSoon = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(look);
    };
    const { signal, abort } = listening();
    document.addEventListener('selectionchange', lookSoon, { signal });
    window.addEventListener('resize', lookSoon, { signal });
    chat?.addEventListener('scroll', () => isHeld && lookSoon(), { signal, passive: true });
    const first = { signal, capture: true };
    window.addEventListener(
      'pointerdown',
      ({ target }) => {
        if (target instanceof Node && bar.current?.contains(target)) return;
        isPressed = true;
        show(null);
      },
      first,
    );
    window.addEventListener('pointerup', () => ((isPressed = false), lookSoon()), first);
    window.addEventListener('pointercancel', () => (isPressed = false), first);
    window.addEventListener(
      'keydown',
      event => {
        if (event.key !== 'Escape' || !isHeld) return;
        letGo();
        show(null);
        event.stopPropagation();
      },
      first,
    );
    return () => {
      abort();
      cancelAnimationFrame(frame);
    };
  }, [tools, bar]);

  return [shown, () => setShown(null)] as const;
}

function listening() {
  const listener = new AbortController();
  return { signal: listener.signal, abort: () => listener.abort() };
}
