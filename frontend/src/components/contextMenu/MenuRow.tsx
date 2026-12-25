import { useLayoutEffect, useRef } from 'react';
import { cn } from '@/lib/cn.ts';
import type { MenuItem } from './ContextMenus.ts';
import { drawingOf } from './drawings.ts';
import { askToBeSure } from './motion.ts';

const LONG_LABEL = 28;

interface MenuRowProps {
  id: string;
  item: MenuItem;
  isHot: boolean;
  isSure: boolean;
  onPoint: () => void;
  onChoose: () => void;
}

function wordsColor({ risky, off }: MenuItem, isHot: boolean, isSure: boolean) {
  if (isSure) return 'text-menu-hot';
  if (off) return 'text-menu-off';
  if (risky) return 'text-menu-risky';
  return isHot && 'text-menu-hot';
}

export function MenuRow({ id, item, isHot, isSure, onPoint, onChoose }: MenuRowProps) {
  const { label, icon, hint, face, off, sub } = item;
  const row = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (isSure && row.current) askToBeSure(row.current);
  }, [isSure]);
  return (
    <button
      ref={row}
      type="button"
      role="menuitem"
      id={id}
      tabIndex={-1}
      aria-disabled={off || undefined}
      aria-haspopup={sub && 'menu'}
      data-hot={isHot || undefined}
      data-motion={drawingOf(icon).motion}
      onPointerMove={onPoint}
      onClick={event => {
        event.stopPropagation();
        onChoose();
      }}
      className={cn('context-menu-row', wordsColor(item, isHot, isSure))}
    >
      <span data-part="" className="relative grid size-16 flex-none place-items-center">
        {face ? <span className="context-menu-face">{face}</span> : <MenuIcon name={icon} />}
      </span>
      <span
        data-part=""
        data-words=""
        title={label.length > LONG_LABEL ? label : ''}
        className="relative min-w-0 flex-1 truncate"
      >
        {isSure ? 'Click again to be sure' : label}
      </span>
      {hint && <span className="context-menu-hint">{hint}</span>}
      {sub && <MoreMark />}
      {isSure && <span data-fill="" className="absolute inset-0 -z-1 rounded-menu-row bg-menu-sure" />}
    </button>
  );
}

const MenuIcon = ({ name }: { name?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="context-menu-icon"
  >
    {drawingOf(name)
      .lines.split(/ (?=M)/)
      .map(line => (
        <path key={line} pathLength="1" d={line} />
      ))}
  </svg>
);

const MoreMark = () => (
  <svg
    viewBox="0 0 12 12"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="context-menu-more"
  >
    <path d="M4.5 2.5 8 6 4.5 9.5" />
  </svg>
);
