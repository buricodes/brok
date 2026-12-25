import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/cn.ts';
import { useEscape } from '@/lib/useEscape.ts';
import { AT_THE_MAC, type Category } from '../categories.ts';
import { Swatch } from '../parts/Swatch.tsx';

interface CategoryPickerProps {
  name: string;
  category: Category;
  isYours: boolean;
  onPicking: (isPicking: boolean) => void;
  onPick: (category: string, close: () => void) => void;
}

export function CategoryPicker(props: CategoryPickerProps) {
  const { category, isYours, onPicking } = props;
  const button = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const show = (isShown: boolean) => {
    setIsOpen(isShown);
    onPicking(isShown);
  };
  return (
    <>
      <button
        ref={button}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => show(!isOpen)}
        className={cn(
          'inline-flex h-26 items-center gap-6 rounded-pill py-0 ps-9 pe-8 text-day-label font-medium whitespace-nowrap hover:bg-fill-strong hover:text-text',
          isOpen ? 'bg-fill-strong text-text' : 'bg-quiet-fill text-text-soft',
        )}
      >
        <Swatch of={category} />
        {category.name}
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="text-text-faint">
          <path
            d="M2.5 4l2.5 2.5L7.5 4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {isYours && <i className="size-5 rounded-half bg-pink-mid" />}
      </button>
      {isOpen && <Choices {...props} button={button} onClose={() => show(false)} />}
    </>
  );
}

interface ChoicesProps extends CategoryPickerProps {
  button: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}
const WIDTH = 300;

function placeUnder(button: HTMLElement, box: HTMLElement) {
  const area = box.offsetParent;
  if (!area) return;
  const from = area.getBoundingClientRect();
  const { right, bottom } = button.getBoundingClientRect();
  box.style.left = `${Math.max(8, right - WIDTH - from.left)}px`;
  box.style.top = `${bottom + 6 - from.top + area.scrollTop}px`;
}

function Choices({ name, category, isYours, button, onPick, onClose }: ChoicesProps) {
  const box = useRef<HTMLDivElement>(null);
  const [area] = useState(() => button.current?.closest('[data-report]') ?? null);
  useEscape(true, onClose);
  const closeOutside = useEffectEvent((target: Node) => {
    if (!box.current?.contains(target) && !button.current?.contains(target)) onClose();
  });
  useEffect(() => {
    if (button.current && box.current) placeUnder(button.current, box.current);
    const listen = ({ target }: Event) => closeOutside(target as Node);
    document.addEventListener('click', listen);
    return () => document.removeEventListener('click', listen);
  }, [button]);
  if (!area) return null;
  return createPortal(
    <div
      ref={box}
      role="dialog"
      aria-label={`Category for ${name}`}
      className="absolute z-40 w-300 origin-top-right animate-picker-in rounded-panel bg-picker p-8 shadow-picker motion-reduce:animate-none"
    >
      <div className="px-8 pt-6 pb-8 text-day-picker text-text-quiet">
        <b className="block text-day-picker-name font-semibold text-text">{name}</b>
        {isYours ? 'You put this' : 'Brok put this'} in {category.name}. Pick what fits. It changes every day,
        past ones too.
      </div>
      <div className="grid grid-cols-[1fr_1fr] gap-2" role="radiogroup">
        {AT_THE_MAC.map(choice => (
          <Choice
            key={choice.id}
            of={choice}
            isOn={choice.id === category.id}
            onPick={() => onPick(choice.id, onClose)}
          />
        ))}
      </div>
    </div>,
    area,
  );
}

function Choice({ of, isOn, onPick }: { of: Category; isOn: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={isOn}
      onClick={onPick}
      className={cn(
        'flex h-32 items-center gap-8 rounded-button px-8 py-0 text-start text-day-small text-text hover:bg-fill',
        isOn && 'bg-fill',
      )}
    >
      <Swatch of={of} />
      {of.name}
      {isOn && (
        <span className="ms-auto text-day-label text-text-soft" aria-hidden="true">
          ✓
        </span>
      )}
    </button>
  );
}
