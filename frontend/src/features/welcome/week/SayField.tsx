import type { KeyboardEvent } from 'react';
import type { Topic } from '@shared/helpers.ts';
import { cn } from '@/lib/cn.ts';
import { colorOfBot } from '@/lib/faces/colors.ts';
import { isReady } from '../desk/state.ts';
import type { ScreenProps } from '../screenProps.ts';
import { findBots, LONGEST_TEXT, type } from './actions.ts';
import { MicrophoneButton } from './MicrophoneButton.tsx';
import { speak } from './speak.ts';
import { piecesOf } from './words.ts';

const PLACEHOLDER = 'I run a small shop and most of my day goes into…';
const SWITCHED_OFF = '#6b6b6e';
const KEEPS_LAST_LINE = '\u200b';
const WORDS =
  'col-start-1 row-start-1 m-0 p-0 text-welcome-tell font-ask tracking-welcome-tell break-words whitespace-pre-wrap max-roomy:text-welcome-tell-small';

function Marked({ text, topics, off }: { text: string; topics: Topic[]; off: string[] }) {
  return piecesOf(text, topics).map(({ text: words, from, topic }) =>
    topic ? (
      <span
        key={topic.id}
        style={{ textDecorationColor: off.includes(topic.id) ? SWITCHED_OFF : colorOfBot(topic.color) }}
        className="underline decoration-3 underline-offset-7 transition-opacity duration-180 ease-[ease] [text-decoration-skip-ink:none] motion-safe:animate-welcome-mark"
      >
        {words}
      </span>
    ) : (
      <span key={`from${from}`}>{words}</span>
    ),
  );
}

export function SayField({ desk, state }: ScreenProps) {
  const { text, off } = state.week;
  function press(event: KeyboardEvent) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    void findBots(desk);
  }
  return (
    <div
      data-in="row"
      className="relative mt-28 grid border-b border-floor pe-56 pb-16 transition-colors duration-180 focus-within:border-pink-soft"
    >
      <div aria-hidden="true" className={cn(WORDS, 'pointer-events-none min-h-84', !text && 'text-close')}>
        {text ? <Marked text={text} topics={state.topics} off={off} /> : PLACEHOLDER}
        {KEEPS_LAST_LINE}
      </div>
      <textarea
        data-first-stop
        aria-label="What fills your week"
        spellCheck={false}
        maxLength={LONGEST_TEXT}
        value={text}
        onChange={event => type(desk, event.target.value)}
        onKeyDown={press}
        className={cn(
          WORDS,
          'size-full resize-none overflow-hidden border-0 bg-transparent text-transparent caret-pink-soft outline-none selection:bg-spoken-chosen',
        )}
      />
      {isReady(state, 'voice') && (
        <MicrophoneButton isListening={state.isListening} onPress={() => void speak(desk)} />
      )}
    </div>
  );
}
