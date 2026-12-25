import { useLayoutEffect, type RefObject } from 'react';
import { cn } from '@/lib/cn.ts';
import type { Phase } from './Dictation.ts';
import type { GhostText } from './ghostWords.ts';

interface GhostProps {
  phase: Phase;
  ghost: GhostText;
  field: RefObject<HTMLTextAreaElement | null>;
  ref: RefObject<HTMLDivElement | null>;
}

const CARET =
  "after:ms-1 after:inline-block after:h-15 after:w-2 after:animate-ghost-caret after:rounded-line after:bg-text after:align-[-3px] after:content-[''] motion-reduce:after:animate-none";
const LISTENING = "after:text-text-quiet after:content-['Listening…']";

export function Ghost({ phase, ghost, field, ref }: GhostProps) {
  const { lead, words, tail, isWaiting } = ghost;
  const isPolishing = phase === 'polishing';
  useLayoutEffect(() => {
    if (ref.current && field.current) ref.current.scrollTop = field.current.scrollTop;
  });
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 overflow-hidden p-4 text-control wrap-break-word whitespace-pre-wrap',
        phase === 'idle' && 'invisible',
      )}
    >
      <span className={cn(isWaiting && lead && "after:content-['_']")}>{lead}</span>
      <span
        className={cn(
          isWaiting && LISTENING,
          !isWaiting && phase === 'listening' && CARET,
          isPolishing && 'tidying-words animate-tidying motion-reduce:animate-none',
        )}
      >
        {words.map(({ id, text, isSoft }) => (
          <span
            key={id}
            className={cn(
              'animate-ghost-word transition-colors duration-200 ease-out motion-reduce:animate-ghost-word-calm',
              isSoft && !isPolishing && 'text-text-soft',
            )}
          >
            {text}
          </span>
        ))}
      </span>
      <span className="text-text-soft">{tail}</span>
    </div>
  );
}
