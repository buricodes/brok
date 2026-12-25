import type { SavingsPart } from '@shared/savings.ts';
import { shareInWords } from './tipContent.ts';

const COLOURS = ['bg-share-1', 'bg-share-2', 'bg-share-3', 'bg-share-4', 'bg-share-5'];

function nameOf({ kind, bot, name }: SavingsPart, isOnlyRoutines: boolean) {
  if (kind === 'routine') return `${bot}: ${name}`;
  if (kind === 'chats') return 'Your chats';
  if (kind === 'rest') return 'Bots asking each other';
  return isOnlyRoutines ? 'Routines' : 'Other routines';
}

export function SharesBar({ parts }: { parts: SavingsPart[] }) {
  const isOnlyRoutines = !parts.some(part => part.kind === 'routine');
  const named = parts.map((part, index) => ({
    share: part.share,
    colour: COLOURS[index],
    name: nameOf(part, isOnlyRoutines),
    words: shareInWords(part.share),
  }));
  return (
    <>
      <div
        role="img"
        aria-label={named.map(({ name, words }) => `${name} ${words}`).join(', ')}
        className="mt-18 mb-12 flex h-12 gap-3"
      >
        {named.map(({ name, colour, share }, index) => (
          <span
            key={name}
            className={`min-w-4 origin-left animate-grow rounded-bar transition-[flex-grow] duration-700 ease-glide ${colour}`}
            style={{ flex: `${share.toFixed(4)} 1 0`, animationDelay: `${index * 60}ms` }}
          />
        ))}
      </div>
      <ul className="m-0 flex list-none flex-wrap gap-x-20 gap-y-6 p-0 text-detail text-legend">
        {named.map(({ name, words, colour }) => (
          <li key={name} className="flex min-w-0 items-center gap-8 wrap-anywhere">
            <i className={`size-8 flex-none rounded-mark ${colour}`} />
            <span>
              {`${name} `}
              <b className="font-semibold text-text tabular-nums">{words}</b>
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
