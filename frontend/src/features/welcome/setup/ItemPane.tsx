import type { ScreenProps } from '../screenProps.ts';
import { Art } from './Art.tsx';
import { BrainChoices } from './BrainChoices.tsx';
import { ITEM_WORDS } from './itemWords.ts';
import { KnowYou } from './KnowYou.tsx';
import { SetItUp } from './SetItUp.tsx';

export function ItemPane({ desk, state }: ScreenProps) {
  const { title, text } = ITEM_WORDS[state.item];
  const item = state.welcome.items[state.item];
  return (
    <section aria-live="polite" className="sticky top-20 pt-4 max-wide:static">
      <Art key={state.item} item={state.item} />
      <h3 data-scene="words" className="mt-18 text-welcome-item font-semibold">
        {title}
      </h3>
      <p data-scene="words" className="mt-6 max-w-welcome-about text-pretty text-nav">
        {text}
      </p>
      {state.item === 'brain' && <BrainChoices desk={desk} state={state} />}
      {state.item === 'notes' ? (
        <KnowYou desk={desk} state={state} />
      ) : (
        item && <SetItUp desk={desk} state={state} item={item} />
      )}
    </section>
  );
}
