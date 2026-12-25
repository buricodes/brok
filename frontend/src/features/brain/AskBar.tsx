import { useEffect, useRef } from 'react';
import { cn } from '@/lib/cn.ts';
import type { useQuestion } from './useQuestion.ts';

export function AskBar({ question }: { question: ReturnType<typeof useQuestion> }) {
  const { words, setWords, hint, isThinking, isListening, ask, hear } = question;
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (isListening && field.current) field.current.scrollLeft = field.current.scrollWidth;
  }, [words, isListening]);

  return (
    <div
      className={cn(
        'absolute bottom-24 left-1/2 flex w-ask -translate-x-1/2 items-center gap-8 rounded-pill border-[.5px] border-track-soft bg-glass py-6 pr-6 pl-16 backdrop-blur-ask',
        isThinking && 'opacity-70',
      )}
    >
      <input
        ref={field}
        value={words}
        placeholder={hint}
        autoComplete="off"
        onChange={event => setWords(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Enter') ask();
          event.stopPropagation();
        }}
        className="min-w-0 flex-1 border-0 bg-transparent px-2 py-1 leading-20 text-text outline-none placeholder:text-text-faint"
      />
      <button
        type="button"
        title="Hold to ask by voice"
        onClick={() => void hear()}
        className={cn(
          'grid size-34 flex-none cursor-pointer place-items-center rounded-half',
          isListening ? 'bg-text text-page' : 'bg-track-soft text-text',
        )}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          className="size-16"
        >
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
        </svg>
      </button>
    </div>
  );
}
