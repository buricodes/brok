import { useEffect, useRef, type PropsWithChildren } from 'react';
import { Button } from '@/components/Button.tsx';
import { cn } from '@/lib/cn.ts';
import { LINE, REPLY_WORDS } from './line.ts';
import { describe } from './results.ts';
import type { Sound } from './sound.ts';
import type { CheckState, VoiceCheck } from './VoiceCheck.ts';

const TITLE = 'max-w-full text-say font-semibold tracking-say text-balance wrap-anywhere';
const TEXT = 'mt-4 mb-18 max-w-talk animate-float-second text-body text-balance wrap-anywhere text-muted';
const CUE = 'mb-6 animate-float text-control';
const WORD = 'mx-word inline-block';

interface TalkProps {
  check: VoiceCheck;
  state: CheckState;
  sound: Sound | null;
}

export function Talk({ check, state, sound }: TalkProps) {
  const { step, words, said, result } = state;
  if (step === 'live') return <ReadThis key="live" words={words} />;
  if (step === 'reply') return <Answer key="reply" said={said} />;
  if (result && sound) return <Outcome key={result.code} check={check} state={state} sound={sound} />;
  return (
    <Panel key="idle">
      <h3 className={cn(TITLE, 'animate-float')}>Can you two hear each other?</h3>
      <p className={TEXT}>
        Read one line to Brok, and Brok answers. Drag a thread to plug in something else.
      </p>
      <div className="animate-float-third">
        <Button
          look="primary"
          size="large"
          disabled={!sound}
          onClick={() => check.press({ action: 'again' })}
        >
          Start the test
        </Button>
      </div>
    </Panel>
  );
}

function Panel({ children }: PropsWithChildren) {
  return <div className="flex min-h-172 flex-col items-center pt-18 text-center">{children}</div>;
}

function ReadThis({ words }: { words: number }) {
  const line = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    line.current?.parentElement?.scrollIntoView({ block: 'nearest' });
  }, []);
  return (
    <Panel>
      <p className={cn(CUE, 'text-pink-soft')}>Read this out loud</p>
      <p ref={line} className={cn(TITLE, 'animate-float-second')}>
        {LINE.map((word, index) => [
          <span
            key={index}
            className={cn(
              WORD,
              'transition-colors duration-160 ease-[ease]',
              index < words ? 'animate-hop text-brightest' : 'text-word',
            )}
          >
            {word}
          </span>,
          ' ',
        ])}
      </p>
    </Panel>
  );
}

function Answer({ said }: { said: number }) {
  return (
    <Panel>
      <p className={cn(CUE, 'text-dim')}>Brok is answering</p>
      <p className={TITLE}>
        {REPLY_WORDS.slice(0, said).map((word, index) => [
          <span key={index} className={cn(WORD, 'animate-spoken text-pink-soft')}>
            {word}
          </span>,
          ' ',
        ])}
      </p>
    </Panel>
  );
}

function Outcome({ check, state, sound }: TalkProps & { sound: Sound }) {
  const { result, isAllowed, isCopied } = state;
  if (!result) return null;
  const { title, text, buttons } = describe(result, { sound, isAllowed });
  return (
    <Panel>
      <h3 className={cn(TITLE, 'animate-float')}>{title}</h3>
      <p className={TEXT}>{text}</p>
      <div className="flex animate-float-third flex-wrap justify-center gap-10">
        {buttons.map((button, index) => (
          <Button
            key={button.label}
            look={index ? 'plain' : 'primary'}
            size="large"
            onClick={() => check.press(button)}
          >
            {button.action === 'report' && isCopied ? 'Copied' : button.label}
          </Button>
        ))}
      </div>
    </Panel>
  );
}
