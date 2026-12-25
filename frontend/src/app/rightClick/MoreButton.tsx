import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn.ts';
import { useStore } from '@/lib/Store.ts';
import { MoreButtonDesk } from './MoreButtonDesk.ts';

export function MoreButton() {
  const button = useRef<HTMLButtonElement>(null);
  const [desk] = useState(() => new MoreButtonDesk());
  const { place, isMenuOpen } = useStore(desk);
  useEffect(() => {
    if (button.current) return desk.watch(button.current);
  }, [desk]);
  return (
    <button
      ref={button}
      type="button"
      tabIndex={-1}
      aria-label="More actions"
      aria-haspopup="menu"
      aria-expanded={isMenuOpen}
      onClick={event => {
        event.stopPropagation();
        desk.openMenu();
      }}
      style={{ left: place.left, top: place.top }}
      className={cn('more-button', place.isShown && 'more-shown', place.isInside && 'more-inside')}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <circle cx="5" cy="12" r="1.8" />
        <circle cx="12" cy="12" r="1.8" />
        <circle cx="19" cy="12" r="1.8" />
      </svg>
    </button>
  );
}
