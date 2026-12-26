import { useState, type SubmitEvent } from 'react';
import { LONGEST_QUESTION } from '@shared/photoAsk.ts';
import { WordButton } from '@/components/WordButton.tsx';
import type { PhotoTalk } from './usePhotoTalk.ts';

export function AskBar({ talk, botName }: { talk: PhotoTalk; botName: string }) {
  const [words, setWords] = useState('');
  const { ask, isAsking, question, problem, suggestions } = talk;
  function send(event: SubmitEvent) {
    event.preventDefault();
    if (isAsking) return;
    ask(words);
    setWords('');
  }
  return (
    <div className="grid w-full max-w-640 justify-items-center gap-8">
      <div className="flex min-h-32 flex-wrap items-center justify-center gap-x-10 text-detail">
        {isAsking ? (
          <span className="photo-looking text-dim">{botName} is looking</span>
        ) : (
          suggestions.map(each => (
            <WordButton key={each} className="text-dim" onClick={() => ask(each)}>
              {each}
            </WordButton>
          ))
        )}
      </div>
      <p role="status" className={problem ? 'm-0 text-detail text-amber' : 'sr-only'}>
        {problem || talk.answer}
      </p>
      <form
        onSubmit={send}
        className="flex min-h-46 w-full items-center gap-10 rounded-bubble bg-raised ps-16 pe-8 focus-within:ring-2 focus-within:ring-ask"
      >
        <input
          value={words}
          maxLength={LONGEST_QUESTION}
          aria-label="Ask about this photo"
          placeholder={question || 'Press anything in the photo, or ask about it'}
          onChange={event => setWords(event.target.value)}
          className="h-46 min-w-0 flex-1 border-0 bg-transparent p-0 text-text outline-none! placeholder:text-dim"
        />
        <button
          type="submit"
          aria-label="Ask"
          disabled={isAsking || !words.trim()}
          className="grid size-30 flex-none place-items-center rounded-half bg-text text-page transition-opacity duration-150 disabled:opacity-40"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="size-16"
          >
            <path d="M12 19V5M6 11l6-6 6 6" />
          </svg>
        </button>
      </form>
    </div>
  );
}
