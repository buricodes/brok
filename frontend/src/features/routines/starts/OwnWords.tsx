import { useRef, type SubmitEvent } from 'react';
import { PageButton } from '@/components/PageButton.tsx';
import type { Start } from './useStart.ts';

export function OwnWords({ start }: { start: Start }) {
  const field = useRef<HTMLInputElement>(null);
  const { isLink, isReading, words } = start;

  function submit(event: SubmitEvent) {
    event.preventDefault();
    if (!words.trim() || isReading) return field.current?.focus();
    void start.readWords();
  }

  return (
    <form
      onSubmit={submit}
      className="mt-20 flex min-h-48 animate-lift-quick items-center gap-10 rounded-write bg-raised ps-18 pe-8 focus-within:shadow-write-focus"
    >
      <input
        ref={field}
        aria-label={isLink ? 'Words it must mention' : 'Say it in your own words'}
        maxLength={400}
        autoComplete="off"
        autoFocus={!isLink}
        placeholder={
          isLink
            ? 'Words it must mention, with commas between them'
            : 'When the landlord sends a contract, tell me the dates in it'
        }
        value={words}
        onChange={event => start.type(event.target.value)}
        className="h-46 min-w-0 flex-1 border-0 bg-transparent text-control text-ellipsis text-text outline-none placeholder:text-axis"
      />
      <PageButton look="main" type="submit" disabled={isReading}>
        {isReading ? 'Reading it' : 'Use this'}
      </PageButton>
    </form>
  );
}
