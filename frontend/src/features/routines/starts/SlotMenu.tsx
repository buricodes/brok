import { useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/cn.ts';
import { useEscape } from '@/lib/useEscape.ts';
import type { SlotChoice } from './choices.ts';

const EDGE = 8;
const GAP = 6;

interface SlotMenuProps {
  slot: HTMLElement | null;
  isOpen: boolean;
  isByKeyboard: boolean;
  choices: SlotChoice[];
  onPick: (choice: SlotChoice) => void;
  onClose: () => void;
}

function placeBeside(slot: HTMLElement, menu: HTMLElement) {
  const { left, top, bottom } = slot.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = menu;
  const isAbove = bottom + GAP + height > innerHeight - EDGE;
  const wished = isAbove ? top - height - GAP : bottom + GAP;
  menu.style.left = `${Math.max(EDGE, Math.min(innerWidth - width - EDGE, left))}px`;
  menu.style.top = `${Math.max(EDGE, wished)}px`;
  menu.style.transformOrigin = `14px ${isAbove ? '100%' : '0'}`;
}

export function SlotMenu({ slot, isOpen, isByKeyboard, choices, onPick, onClose }: SlotMenuProps) {
  const menu = useRef<HTMLDivElement>(null);
  const close = useEffectEvent(onClose);
  useEscape(isOpen, onClose);

  useLayoutEffect(() => {
    if (!isOpen || !slot || !menu.current) return;
    placeBeside(slot, menu.current);
    if (isByKeyboard) menu.current.querySelector('button')?.focus();
  }, [isOpen, slot, isByKeyboard]);

  useEffect(() => {
    if (!isOpen) return;
    const listen = (event: MouseEvent) => {
      if (!menu.current?.contains(event.target as Node) && !slot?.contains(event.target as Node)) close();
    };
    document.addEventListener('click', listen);
    return () => document.removeEventListener('click', listen);
  }, [isOpen, slot]);

  return createPortal(
    <div
      ref={menu}
      className={cn(
        'absolute z-30 min-w-220 rounded-menu border border-fill bg-cover-back p-6 shadow-menu',
        isOpen ? 'menu-open' : 'menu-closed',
      )}
    >
      <div role="menu" className="max-h-340 max-w-slot-menu overflow-auto overscroll-contain">
        {choices.map((choice, place) => (
          <button
            key={place}
            type="button"
            role="menuitem"
            onClick={() => onPick(choice)}
            className="block min-h-36 w-full rounded-button px-12 py-7 text-start text-control leading-22 transition-colors duration-100 ease-[ease] hover:bg-fill"
          >
            <span className="block wrap-anywhere">{choice.text}</span>
            {choice.detail && (
              <small className="block text-label wrap-anywhere text-dim">{choice.detail}</small>
            )}
          </button>
        ))}
      </div>
    </div>,
    document.body,
  );
}
