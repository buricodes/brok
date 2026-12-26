import type { CSSProperties } from 'react';
import { cn } from '@/lib/cn.ts';
import { useChanged } from '../shared/useChanged.ts';

const MOST_SHOWN = 8;

export function WrittenWords({ text }: { text: string }) {
  const isNews = useChanged(text);
  if (!text) return null;
  return (
    <p key={text} className="m-0 mt-6 max-h-198 overflow-y-auto text-body wrap-anywhere whitespace-pre-wrap">
      {text.split(' ').map((word, place) => (
        <span
          key={place}
          style={{ '--place': place } as CSSProperties}
          className={cn(isNews && 'motion-safe:animate-team-word')}
        >
          {word}{' '}
        </span>
      ))}
    </p>
  );
}

export function People({ names }: { names: string[] }) {
  const isNews = useChanged(names.length);
  if (!names.length) return null;
  const more = names.length - MOST_SHOWN;
  const shown = names.slice(0, MOST_SHOWN).map(name => [...name][0]?.toLocaleUpperCase() ?? '');
  return (
    <p className="m-0 mt-10 flex h-28" title={names.join(', ')}>
      <span className="unseen">Goes to {names.join(', ')}</span>
      {[...shown, ...(more > 0 ? [`+${more}`] : [])].map((letter, place) => (
        <span
          key={place}
          aria-hidden="true"
          style={{ '--place': place } as CSSProperties}
          className={cn(
            '-me-6 grid size-28 place-items-center rounded-half bg-bar-others text-label font-semibold shadow-person',
            isNews && 'motion-safe:animate-team-person',
          )}
        >
          {letter}
        </span>
      ))}
    </p>
  );
}
