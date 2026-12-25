import type { NotchLiveMeeting } from '@shared/notch.ts';
import { nth } from '../parts/order.ts';

const SHOWN = 16;

interface LastWordsProps {
  line?: NotchLiveMeeting['lines'][number];
  trouble: string;
}

function placedWords(text: string) {
  const all = text.split(' ');
  const first = Math.max(0, all.length - SHOWN);
  return all.slice(first).map((word, place) => ({ word, key: `${first + place} ${word}` }));
}

export function LastWords({ line, trouble }: LastWordsProps) {
  return (
    <p className="msaid in" style={nth(1)}>
      {trouble && <span className="text-trouble">{trouble}</span>}
      {!trouble && !line && <span className="mts">Listening. The last words show here.</span>}
      {!trouble && line && (
        <>
          <b>{line.who}</b>{' '}
          {placedWords(line.text).map(({ word, key }) => (
            <span key={key} className="new">
              {word}{' '}
            </span>
          ))}
        </>
      )}
    </p>
  );
}
