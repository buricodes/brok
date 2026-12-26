import type { FocusEvent } from 'react';
import type { PostCard } from '@shared/postCard.ts';
import { cn } from '@/lib/cn.ts';
import { useNow } from '@/lib/useNow.ts';
import { SmallNote } from '../shared/CardWords.tsx';
import { inAnHour, timesToOffer } from './postTimes.ts';
import type { PostTools } from './usePost.ts';

const LOOK_AGAIN_MS = 30_000;

interface TimeChoicesProps {
  card: PostCard;
  tools: PostTools;
}

export function TimeChoices({ card, tools }: TimeChoicesProps) {
  const { time } = tools.state;
  useNow(LOOK_AGAIN_MS);
  const choices = timesToOffer(card.best);
  const isBestTime = card.best != null && (time === 'eve' || time === 'tom');
  return (
    <div className="animate-lift-quick">
      <div role="group" aria-label="When to post" className="mt-8 -ml-11 flex flex-wrap gap-2">
        {choices.map(({ name, words }) => (
          <button
            key={name}
            type="button"
            aria-pressed={time === name}
            onClick={() => tools.chooseTime(name)}
            className={cn(
              'post-time-motion min-h-32 rounded-button px-11 text-small leading-22 font-medium',
              time === name ? 'bg-chosen text-brightest' : 'text-legend hover:text-brightest',
            )}
          >
            {words}
          </button>
        ))}
      </div>
      {time === 'own' && <OwnTime tools={tools} />}
      {isBestTime && choices.some(({ name }) => name === time) && (
        <SmallNote className="mt-10">Your last posts did best around this time.</SmallNote>
      )}
    </div>
  );
}

function OwnTime({ tools }: { tools: PostTools }) {
  const usual = inAnHour();
  function fillWhenEmpty({ target }: FocusEvent<HTMLInputElement>) {
    if (!target.value) target.value = usual;
  }
  return (
    <label>
      <span className="unseen">Day and time</span>
      <input
        type="datetime-local"
        defaultValue={tools.state.ownTime || usual}
        min={`${usual.slice(0, 11)}00:00`}
        onInput={event => tools.chooseOwnTime(event.currentTarget.value)}
        onBlur={fillWhenEmpty}
        className="mt-8 min-h-36 rounded-field border-0 bg-fill px-10 py-0 text-option leading-22 text-text scheme-dark"
      />
    </label>
  );
}
