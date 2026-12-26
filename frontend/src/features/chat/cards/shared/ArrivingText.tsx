import { useEffect, useState, type CSSProperties } from 'react';
import { cn } from '@/lib/cn.ts';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';

const WORD_MS = 11;
const LAST_WORD_MS = 360;
const LATEST_PLACE = 90;
const TEXT = 'm-0 border-0 bg-transparent p-0 whitespace-pre-wrap wrap-anywhere';

interface ArrivingTextProps {
  text: string;
  look: string;
  boxLook: string;
  isNew: boolean;
  isWaiting: boolean;
  isLocked: boolean;
  onWrite: (text: string) => void;
}

export function ArrivingText({ look, boxLook, ...rest }: ArrivingTextProps) {
  const { text: body, isNew, isWaiting, isLocked, onWrite } = rest;
  const [seen, setSeen] = useState(isNew ? '' : body);
  const isArriving = body !== seen && !prefersLessMotion();

  useEffect(() => {
    if (!isArriving) return;
    const words = Math.min(LATEST_PLACE, body.split(/\s+/).length);
    const landing = setTimeout(() => setSeen(body), words * WORD_MS + LAST_WORD_MS);
    return () => clearTimeout(landing);
  }, [isArriving, body]);

  function write(text: string) {
    setSeen(text);
    onWrite(text);
  }

  return (
    <div className={cn('writing-motion relative', isWaiting && 'opacity-45')}>
      <textarea
        aria-label="Message"
        value={body}
        placeholder="Write your message"
        readOnly={isLocked}
        aria-busy={isWaiting}
        onChange={event => write(event.target.value)}
        className={cn(
          TEXT,
          look,
          'block field-sizing-content w-full resize-none overscroll-contain outline-none',
          boxLook,
          isArriving && 'text-transparent',
        )}
      />
      {isArriving && <ArrivingWords key={body} text={body} look={look} />}
    </div>
  );
}

const ArrivingWords = ({ text, look }: { text: string; look: string }) => (
  <p aria-hidden="true" className={cn(TEXT, look, 'pointer-events-none absolute inset-0 overflow-hidden')}>
    {text.split(/(\s+)/).map((part, place) =>
      place % 2 ? (
        part
      ) : (
        <span
          key={place}
          className="inline-block max-w-full animate-mail-word"
          style={{ '--place': Math.min(LATEST_PLACE, place / 2) } as CSSProperties}
        >
          {part}
        </span>
      ),
    )}
  </p>
);
