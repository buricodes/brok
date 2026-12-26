import type { CSSProperties } from 'react';
import { cn } from '@/lib/cn.ts';

interface AnswerProps {
  words: string;
  isOnPhoto: boolean;
  style?: CSSProperties;
}

export function Answer({ words, isOnPhoto, style }: AnswerProps) {
  return (
    <p
      style={style}
      className={cn(
        'm-0 text-message wrap-anywhere',
        isOnPhoto ? 'pointer-events-none absolute text-shadow-photo' : 'max-w-640 text-center text-pretty',
      )}
    >
      {words.split(' ').map((word, place) => (
        <span key={place} className="photo-word" style={{ '--place': place } as CSSProperties}>
          {word}{' '}
        </span>
      ))}
    </p>
  );
}
