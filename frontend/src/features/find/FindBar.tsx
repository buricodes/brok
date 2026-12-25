import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Icon } from '@/components/Icon.tsx';
import { SoftButton } from '@/components/SoftButton.tsx';
import { useStore } from '@/lib/Store.ts';
import { ChatSearch } from './ChatSearch.ts';

export interface FindNews {
  isOpen: boolean;
  opening: number;
  drawing: number;
  hasMore: boolean;
}

interface FindBarProps {
  news: FindNews;
  onClose: () => void;
  onEarlierMessages: () => void;
}

export function FindBar(props: FindBarProps) {
  const [search] = useState(() => new ChatSearch());
  const [typed, setTyped] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const { isOpen, opening, drawing, hasMore } = props.news;

  const start = useEffectEvent(() => {
    field.current?.focus();
    field.current?.select();
    if (typed) search.find(typed, true);
  });
  useEffect(() => {
    if (!isOpen) return;
    start();
    return () => search.close();
  }, [isOpen, opening, search]);
  const findAgain = useEffectEvent(() => search.find(typed, false));
  useEffect(() => {
    if (drawing) findAgain();
  }, [drawing]);

  if (!isOpen) return null;
  return (
    <div
      role="search"
      onKeyDown={event => {
        if (event.key !== 'Escape') return;
        event.stopPropagation();
        props.onClose();
      }}
      className="absolute top-60 right-16 z-6 flex h-40 items-center gap-4 rounded-pill bg-raised pr-6 pl-12 shadow-find-bar"
    >
      <Icon name="search" className="size-15 flex-none text-text-quiet" />
      <input
        ref={field}
        value={typed}
        placeholder="Find in chat"
        aria-label="Find in chat"
        autoComplete="off"
        spellCheck={false}
        onChange={event => {
          setTyped(event.target.value);
          search.find(event.target.value, true);
        }}
        onKeyDown={event => {
          if (event.key !== 'Enter') return;
          event.preventDefault();
          search.step(event.shiftKey ? 1 : -1);
        }}
        className="w-200 border-0 bg-transparent px-4 py-0 text-detail leading-22 text-text outline-none"
      />
      <Matches
        search={search}
        hasMore={hasMore}
        onEarlierMessages={props.onEarlierMessages}
        onClose={props.onClose}
      />
    </div>
  );
}

function Matches({
  search,
  hasMore,
  onEarlierMessages,
  onClose,
}: Omit<FindBarProps, 'news'> & { search: ChatSearch; hasMore: boolean }) {
  const { words, count, at } = useStore(search);
  const isMissing = !!words && !count;
  const nothing = hasMore ? 'Not in loaded messages' : 'No matches';
  return (
    <>
      <span role="status" className="text-label leading-22 whitespace-nowrap text-text-quiet tabular-nums">
        {isMissing && nothing}
        {count > 0 && `${at + 1} of ${count}`}
      </span>
      {isMissing && hasMore && (
        <SoftButton onClick={onEarlierMessages} className="h-26 px-10 text-label leading-22">
          Load earlier
        </SoftButton>
      )}
      <FindButton
        label="Earlier match"
        title="Earlier match (Enter)"
        line="m18 15-6-6-6 6"
        onClick={() => search.step(-1)}
      />
      <FindButton
        label="Later match"
        title="Later match (Shift Enter)"
        line="m6 9 6 6 6-6"
        onClick={() => search.step(1)}
      />
      <FindButton label="Close find" title="Close (Esc)" line="M6 6l12 12M18 6 6 18" onClick={onClose} />
    </>
  );
}

interface FindButtonProps {
  label: string;
  title: string;
  line: string;
  onClick: () => void;
}

const FindButton = ({ label, title, line, onClick }: FindButtonProps) => (
  <button
    type="button"
    title={title}
    aria-label={label}
    onClick={onClick}
    className="grid size-28 flex-none place-items-center rounded-half text-text-quiet hover:bg-fill hover:text-text"
  >
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-15">
      <path d={line} />
    </svg>
  </button>
);
