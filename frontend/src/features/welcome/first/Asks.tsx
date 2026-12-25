import { useRef, useState } from 'react';
import { cn } from '@/lib/cn.ts';
import { finish } from '../desk/moves.ts';
import { Button } from '../parts/Button.tsx';
import type { ScreenProps } from '../screenProps.ts';
import { FIRST_ASKS } from './asks.ts';
import { MessageField } from './MessageField.tsx';
import { sendFirstAsk } from './sendFirstAsk.ts';

interface AskButtonProps {
  words: string;
  isChosen: boolean;
  onChoose: () => void;
}

function AskButton({ words, isChosen, onChoose }: AskButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={isChosen}
      onClick={onChoose}
      className={cn(
        'flex min-h-58 items-center justify-center gap-12 text-center text-welcome-ask font-medium transition-colors duration-180 low:min-h-42',
        'hover:text-drawing',
        isChosen ? 'text-text' : 'text-ask-idle',
      )}
    >
      <svg
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={cn(
          'size-20 text-pink-soft welcome-ask-motion',
          !isChosen && 'transform-[translateX(-10px)] opacity-0',
        )}
      >
        <path d="M3 10h13M11 5l5 5-5 5" />
      </svg>
      {words}
    </button>
  );
}

export function Asks({ desk, state }: ScreenProps) {
  const field = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState(state.message);
  function choose(message: string) {
    desk.change({ message });
    setTyped(message);
    field.current?.focus();
  }
  function send() {
    const message = typed.trim();
    if (message) void sendFirstAsk(desk, message);
    else field.current?.focus();
  }
  return (
    <>
      <div role="group" aria-label="Ideas for a first job" className="grid w-welcome-asks">
        {[...FIRST_ASKS, desk.outside.interview.title].map(ask => (
          <AskButton key={ask} words={ask} isChosen={state.message === ask} onChoose={() => choose(ask)} />
        ))}
      </div>
      <MessageField ref={field} value={typed} onChange={setTyped} onSend={send} />
      <Button look="words" onClick={() => void finish(desk)}>
        Just open Brok
      </Button>
    </>
  );
}
