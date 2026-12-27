import type { Wish } from '@shared/checks.ts';
import { cn } from '@/lib/cn.ts';
import { piecesOf, stateInWords } from './checkWords.ts';

const LOOKS: Record<Wish['state'], string> = {
  open: '',
  ok: 'asked-known hover:text-brightest',
  missing: 'asked-known text-pink-soft hover:text-link-hover',
  unsure: '',
  left: 'opacity-45',
};

interface AskedWordsProps {
  words: string;
  wishes: Wish[];
  chosen: number;
  onPoint: (wish: number) => void;
}

export function AskedWords({ words, wishes, chosen, onPoint }: AskedWordsProps) {
  return piecesOf(words, wishes).map(({ text, wish }, place) => {
    const asked = wish === undefined ? null : wishes[wish];
    if (wish === undefined || !asked) return <span key={place}>{text}</span>;
    return (
      <span
        key={place}
        role="button"
        tabIndex={0}
        aria-label={`${text}: ${stateInWords(asked)}`}
        onMouseEnter={() => onPoint(wish)}
        onMouseLeave={() => onPoint(-1)}
        onClick={() => onPoint(wish)}
        onKeyDown={event => event.key === 'Enter' && onPoint(wish)}
        onFocus={() => onPoint(wish)}
        onBlur={() => onPoint(-1)}
        className={cn(
          'asked-words cursor-default',
          LOOKS[asked.state],
          chosen >= 0 && chosen !== wish && 'opacity-45',
        )}
      >
        {text}
      </span>
    );
  });
}
