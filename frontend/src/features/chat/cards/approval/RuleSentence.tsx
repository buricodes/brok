import type { RuleOffer } from '@shared/approval.ts';
import { cn } from '@/lib/cn.ts';
import { PINK_FOCUS } from './QuietButton.tsx';
import { HOW_WORDS, type RuleChoice, type RulePart } from './ruleOffer.ts';

interface RuleSentenceProps {
  offer: RuleOffer;
  choice: RuleChoice;
  botName: string;
  onTurn: (part: RulePart) => void;
}

export function RuleSentence({ offer, choice, botName, onTurn }: RuleSentenceProps) {
  const what = (offer.what[choice.what] ?? offer.what[0])?.text ?? '';
  const how = <Slot label="When" words={HOW_WORDS[choice.how]} onTurn={() => onTurn('how')} />;
  const does =
    offer.what.length > 1 ? (
      <Slot label="What" words={what} onTurn={() => onTurn('what')} />
    ) : (
      <b className="font-semibold">{what}</b>
    );
  return (
    <p className="mx-0 mt-4 mb-2 text-rule-offer font-medium tracking-helper text-pretty wrap-anywhere">
      {offer.one ? (
        <b className="font-semibold">{botName}</b>
      ) : (
        <Slot label="Who" words={choice.who ? 'Every Bot' : botName} onTurn={() => onTurn('who')} />
      )}
      {' may '}
      {choice.how === 'never' ? how : does} {choice.how === 'never' ? does : how}.
    </p>
  );
}

function Slot({ label, words, onTurn }: { label: string; words: string; onTurn: () => void }) {
  return (
    <button
      type="button"
      aria-label={`${label}: ${words}. Click to change`}
      onClick={onTurn}
      className={cn(
        'inline-block max-w-full rounded-small px-2 py-3 text-start tracking-[inherit] text-pink-soft transition-colors duration-120 ease-[ease] hover:bg-slot-hover hover:text-link-hover',
        PINK_FOCUS,
      )}
    >
      <span
        key={words}
        className="inline-block animate-slot-turn underline decoration-pink decoration-[1.5px] underline-offset-5 motion-reduce:animate-none"
      >
        {words}
      </span>
    </button>
  );
}
