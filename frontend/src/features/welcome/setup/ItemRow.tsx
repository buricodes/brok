import type { ItemId } from '@shared/welcome.ts';
import { cn } from '@/lib/cn.ts';
import type { ScreenProps } from '../screenProps.ts';
import { openItem } from './actions.ts';
import { ITEM_WORDS, statusOf, type ItemLook } from './itemWords.ts';

const LOOKS: Record<ItemLook, string> = {
  quiet: 'text-dim',
  done: 'text-ready',
  waiting: 'text-your-turn',
  needed: 'text-pink-soft',
};

export function ItemRow({ id, desk, state }: ScreenProps & { id: ItemId }) {
  const { name, about, icon } = ITEM_WORDS[id];
  const [words, look] = statusOf(state, id);
  const isOpen = state.item === id;
  return (
    <button
      type="button"
      data-in="row"
      data-first-stop={isOpen || undefined}
      aria-expanded={isOpen}
      onClick={() => openItem(desk, id)}
      className={cn(
        'relative grid min-h-66 w-full grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-14 border-b border-track-soft *:relative',
        'before:absolute! before:-inset-x-14 before:inset-y-3 before:rounded-menu before:bg-item-open before:transition-opacity before:duration-150',
        'max-spread:min-h-58 max-spread:gap-10 max-wide:py-8 low:min-h-54',
        isOpen ? 'before:opacity-100' : 'before:opacity-0',
        'hover:before:opacity-70',
      )}
    >
      <svg
        viewBox="0 0 30 30"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={cn('size-30 fill-none', isOpen ? 'stroke-pink-soft' : 'stroke-drawing')}
      >
        <path d={icon} />
      </svg>
      <span>
        <b className="block font-semibold">{name}</b>
        <span className="block text-welcome-small text-dim">{state.welcome.items[id]?.how || about}</span>
      </span>
      <span className={cn('flex items-center gap-7 text-welcome-state font-semibold', LOOKS[look])}>
        {words}
      </span>
    </button>
  );
}
