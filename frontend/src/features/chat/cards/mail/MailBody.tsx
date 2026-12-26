import { useEffect, useState, type CSSProperties } from 'react';
import { cn } from '@/lib/cn.ts';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';

const WORD_MS = 11;
const LAST_WORD_MS = 360;
const LATEST_PLACE = 90;
const TEXT = 'm-0 border-0 bg-transparent p-0 text-mail whitespace-pre-wrap wrap-anywhere';

interface MailBodyProps {
  body: string;
  isNew: boolean;
  isWaiting: boolean;
  isLocked: boolean;
  onWrite: (text: string) => void;
}

export function MailBody({ body, isNew, isWaiting, isLocked, onWrite }: MailBodyProps) {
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
          'block field-sizing-content max-h-mail min-h-50 w-full resize-none overscroll-contain outline-none placeholder:text-dim',
          isArriving ? 'text-transparent' : 'text-text',
        )}
      />
      {isArriving && <ArrivingWords key={body} text={body} />}
    </div>
  );
}

const ArrivingWords = ({ text }: { text: string }) => (
  <p aria-hidden="true" className={cn(TEXT, 'pointer-events-none absolute inset-0 overflow-hidden')}>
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
