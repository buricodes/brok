import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn.ts';
import { placeOf, type PickedTools } from './selection.ts';
import { letGo, usePicked } from './usePicked.ts';

export function PickedWords(given: PickedTools) {
  const [tools] = useState(given);
  const bar = useRef<HTMLDivElement>(null);
  const [shown, hide] = usePicked(tools, bar);
  const [latest, setLatest] = useState(shown);
  if (shown && shown !== latest) setLatest(shown);

  useLayoutEffect(() => {
    if (!shown || !bar.current) return;
    const { left, top } = placeOf(shown, shown.side, bar.current);
    bar.current.style.left = `${left}px`;
    bar.current.style.top = `${top}px`;
  }, [shown]);

  const act = (action: (words: string, who: string, rowId: string) => unknown) => async () => {
    if (!shown) return;
    await action(shown.text, shown.who, shown.rowId);
    letGo();
    hide();
  };
  async function copy(words: string) {
    await navigator.clipboard.writeText(words);
    tools.onNote('Copied');
  }

  return (
    <div
      ref={bar}
      role="toolbar"
      aria-label="The words you selected"
      onPointerDown={event => event.preventDefault()}
      onClick={event => event.stopPropagation()}
      className={cn(
        'fixed top-0 left-0 z-30 gap-2 rounded-menu bg-picked p-4 shadow-picked',
        shown ? 'picked-open' : 'picked-closed',
        latest?.side === 'below' ? 'origin-top' : 'origin-bottom',
      )}
    >
      <PickButton onPress={act((words, who) => tools.onQuote(who, words))}>Quote</PickButton>
      <PickButton onPress={act((words, who) => tools.onQuote(who, words) && tools.onExplain())}>
        Explain this
      </PickButton>
      <PickButton onPress={act(copy)}>Copy</PickButton>
      {latest?.canPost && (
        <PickButton onPress={act((words, _who, rowId) => tools.onPost(rowId, words))}>Post on X</PickButton>
      )}
    </div>
  );
}

const PickButton = ({ children, onPress }: { children: ReactNode; onPress: () => Promise<void> }) => (
  <button
    type="button"
    onClick={() => void onPress()}
    className="press-motion min-h-32 rounded-field px-11 text-action leading-22 font-semibold whitespace-nowrap text-text hover:bg-chosen focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-pink-soft active:scale-96"
  >
    {children}
  </button>
);
