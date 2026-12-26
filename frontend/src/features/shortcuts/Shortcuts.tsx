import { useEffect, useEffectEvent, useRef } from 'react';
import { Icon } from '@/components/Icon.tsx';
import { shortcutName } from '@/lib/commandKey.ts';
import { Keyboard } from './Keyboard.tsx';
import { ShortcutRow } from './ShortcutRow.tsx';
import { useShortcuts } from './useShortcuts.ts';

function useClickOutside(onClickOutside: () => void) {
  const inside = useRef<HTMLElement>(null);
  const leave = useEffectEvent(onClickOutside);
  useEffect(() => {
    const press = ({ target }: PointerEvent) => {
      if (target instanceof Node && !inside.current?.contains(target)) leave();
    };
    addEventListener('pointerdown', press, true);
    return () => removeEventListener('pointerdown', press, true);
  }, []);
  return inside;
}

export function Shortcuts({ onClose }: { onClose: (givesFocusBack?: boolean) => void }) {
  const panel = useClickOutside(() => onClose(false));
  const { typed, type, found, caps, pointed, point, isTappedTwice, standingOf } = useShortcuts(onClose);
  return (
    <section
      ref={panel}
      role="dialog"
      aria-label="Shortcuts"
      className="fixed inset-y-12 right-12 z-35 flex w-432 max-w-shortcuts animate-shortcuts flex-col overflow-hidden rounded-bubble bg-shortcuts shadow-shortcuts"
    >
      <div className="flex h-46 flex-none items-center gap-9 border-0 border-b border-solid border-rule pr-8 pl-16 text-count focus-within:text-text">
        <Icon name="search" className="size-16 flex-none" />
        <input
          autoFocus
          value={typed}
          onChange={event => type(event.target.value)}
          placeholder="Find a shortcut, or press it"
          aria-label="Find a shortcut, or press it"
          autoComplete="off"
          spellCheck={false}
          className="h-46 min-w-0 flex-1 border-0 bg-transparent text-control text-text outline-none placeholder:text-count"
        />
        <button
          type="button"
          onClick={() => onClose()}
          aria-label="Close shortcuts"
          className="grid size-30 place-items-center rounded-half text-dim hover:bg-fill hover:text-text"
        >
          <Icon name="close" className="size-15" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-8 pt-2 pb-8">
        {found.map(({ title, shortcuts }) => (
          <section key={title} aria-label={title}>
            <h2 className="m-0 px-8 pt-9 pb-2 text-label font-medium text-count">{title}</h2>
            <ul className="m-0 list-none p-0">
              {shortcuts.map(shortcut => (
                <ShortcutRow
                  key={shortcut.does}
                  shortcut={shortcut}
                  standing={standingOf(shortcut)}
                  isPointedAt={pointed === shortcut}
                  litCaps={caps}
                  onPoint={isPointedAt => point(isPointedAt ? shortcut : null)}
                />
              ))}
            </ul>
          </section>
        ))}
        {!found.length && (
          <p role="status" className="m-0 px-8 py-20 text-small text-dim">
            {`No shortcut for that. Press ${shortcutName('K', ' ')} to find it by name instead.`}
          </p>
        )}
      </div>
      <Keyboard caps={caps} isTappedTwice={isTappedTwice} />
    </section>
  );
}
