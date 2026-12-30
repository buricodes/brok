import { TryAgainButton } from '@/components/waiting/Waiting.tsx';
import { cn } from '@/lib/cn.ts';
import type { Moment } from './scene.ts';

const TRAIL = cn(
  'before:absolute before:start-3/5 before:-bottom-17 before:size-13 before:rounded-half before:bg-tip',
  'after:absolute after:start-4/7 after:-bottom-28 after:size-7 after:rounded-half after:bg-tip',
);
const DOTS = [0, 1, 2];

export function ThoughtBubble({ moment, onTryAgain }: { moment: Moment; onTryAgain: () => void }) {
  const { bubble, words, canTryAgain } = moment;
  if (bubble === 'none') return null;
  return (
    <div
      className={cn(
        'pointer-events-auto relative flex w-max max-w-thought min-w-0 animate-thought items-center gap-12 rounded-thought bg-tip px-18 py-12 text-found text-text motion-reduce:animate-none',
        TRAIL,
      )}
    >
      {bubble === 'dots' ? <Dots /> : <Letters key={words} words={words} />}
      {canTryAgain && <TryAgainButton onPress={onTryAgain} />}
    </div>
  );
}

const Dots = () => (
  <span aria-hidden="true" className="flex h-22 items-center gap-5">
    {DOTS.map(place => (
      <i
        key={place}
        style={{ '--place': place }}
        className="block size-7 thought-dot rounded-half bg-text opacity-66"
      />
    ))}
  </span>
);

const Letters = ({ words }: { words: string }) => (
  <span className="min-w-0">
    <span className="unseen">{words}</span>
    <span aria-hidden="true">
      {[...words].map((letter, place) => (
        <span key={place} style={{ '--place': place }} className="typed-letter">
          {letter}
        </span>
      ))}
    </span>
  </span>
);
