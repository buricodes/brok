import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { isCommandPress } from '@/lib/commandKey.ts';
import { FinderIcon } from './FinderIcon.tsx';
import { Results } from './Results.tsx';
import type { FinderActions, Thing } from './things.ts';
import { useFinder } from './useFinder.ts';

interface FinderProps extends FinderActions {
  onChoose: (thing: Thing) => void;
  onClose: () => void;
}

export function Finder({ onChoose, onClose, ...actions }: FinderProps) {
  const { typed, mainBot, things, at, type, setAt } = useFinder(actions);
  const list = useRef<HTMLDivElement>(null);

  function move(by: number) {
    if (!things.length) return;
    const next = (at + by + things.length) % things.length;
    setAt(next);
    const rows = list.current?.querySelectorAll('[role=option]');
    void rows?.[next]?.scrollIntoView({ block: 'nearest' });
    if (!next && list.current) list.current.scrollTop = 0;
  }
  function press(event: KeyboardEvent) {
    if (event.nativeEvent.isComposing) return;
    const chosen = things[at];
    if (event.key === 'ArrowDown') move(1);
    else if (event.key === 'ArrowUp') move(-1);
    else if (event.key === 'Enter') {
      if (chosen) onChoose(chosen);
    } else if (event.key === 'Escape' || (isCommandPress(event) && event.key === 'k')) onClose();
    else if (event.key !== 'Tab') return;
    event.preventDefault();
    event.stopPropagation();
  }

  return (
    <div
      onKeyDown={press}
      onMouseDown={event => event.target instanceof HTMLInputElement || event.preventDefault()}
      onClick={event => {
        event.stopPropagation();
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed inset-0 z-60 bg-finder-shade"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Find anything"
        className="finder-place absolute left-1/2 flex -translate-x-1/2 flex-col overflow-hidden rounded-finder bg-finder p-8 shadow-finder"
      >
        <label className="flex flex-none items-center gap-12 px-14 text-text-soft">
          <FinderIcon name="glass" className="size-20 flex-none" />
          <input
            autoFocus
            value={typed}
            onChange={event => type(event.target.value)}
            placeholder="Find a Bot, a setting or something said"
            aria-label="Find a Bot, a page, a setting or something said"
            autoComplete="off"
            spellCheck={false}
            role="combobox"
            aria-expanded="true"
            aria-controls="finder-results"
            aria-activedescendant={things.length ? `finder-${at}` : ''}
            className="h-50 min-w-0 flex-1 border-0 bg-transparent px-2 py-1 text-heading outline-none placeholder:text-finder-hint"
          />
        </label>
        <Results
          ref={list}
          mainBot={mainBot}
          things={things}
          typed={typed}
          at={at}
          onPoint={setAt}
          onChoose={onChoose}
        />
        <div className="flex flex-none gap-18 px-14 pt-10 pb-6 text-label text-axis">
          <Hint keys="↑ ↓">Move</Hint>
          <Hint keys="↵">Open</Hint>
          <Hint keys="esc">Close</Hint>
        </div>
      </section>
    </div>
  );
}

const Hint = ({ keys, children }: { keys: string; children: ReactNode }) => (
  <span>
    <kbd className="mr-5 font-sans text-label font-semibold text-finder-key">{keys}</kbd>
    {children}
  </span>
);
