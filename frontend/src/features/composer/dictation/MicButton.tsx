import { cn } from '@/lib/cn.ts';
import { useStore } from '@/lib/Store.ts';
import { ComposerIcon } from '../ComposerIcon.tsx';
import { FAINT, ROUND } from '../buttons.tsx';
import type { Dictation, Phase } from './Dictation.ts';
import { BARS, heightOf } from './Levels.ts';

const PART = 'mic-part-motion col-start-1 row-start-1';
const AWAY = 'scale-25 opacity-0 blur-xs motion-reduce:scale-none motion-reduce:blur-none';

export function MicButton({ dictation, phase }: { dictation: Dictation; phase: Phase }) {
  const isListening = phase === 'listening';
  const label = isListening ? 'Stop and keep the text' : 'Speak';
  return (
    <button
      type="button"
      id="mic"
      title={label}
      aria-label={label}
      aria-pressed={isListening}
      disabled={phase === 'polishing'}
      onMouseDown={event => event.preventDefault()}
      onClick={() => void (isListening ? dictation.stop() : dictation.start())}
      className={cn(ROUND, isListening ? 'bg-text text-page' : FAINT, phase === 'polishing' && 'opacity-40')}
    >
      <ComposerIcon name="mic" className={cn(PART, 'size-16', isListening && AWAY)} />
      <span className={cn(PART, 'flex h-14 items-center gap-2', !isListening && AWAY)}>
        <Bars dictation={dictation} />
      </span>
    </button>
  );
}

function Bars({ dictation }: { dictation: Dictation }) {
  const levels = useStore(dictation.levels);
  return Array.from({ length: BARS }, (_, bar) => (
    <i
      key={bar}
      className="h-full w-2 rounded-line bg-current transition-transform duration-90 ease-linear"
      style={{ transform: `scaleY(${heightOf(levels, bar)})` }}
    />
  ));
}
