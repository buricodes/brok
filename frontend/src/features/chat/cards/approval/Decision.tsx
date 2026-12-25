import { useState } from 'react';
import type { Approval, RuleOffer } from '@shared/approval.ts';
import { SoftButton, type SoftButtonProps } from '@/components/SoftButton.tsx';
import { callBrok } from '@/lib/api.ts';
import { cn } from '@/lib/cn.ts';
import { doneSchema } from '@/lib/saving.ts';
import { useKeptState } from '@/lib/useKeptState.ts';
import { CarefulButton } from '../CarefulButton.tsx';
import { useAnswer } from '../useAnswer.ts';
import { PINK_FOCUS, QuietButton } from './QuietButton.tsx';
import { firstChoice, turn } from './ruleOffer.ts';
import { RuleSentence } from './RuleSentence.tsx';

const ALLOW = 1;
const DENY = 2;
const BUTTONS = 'mt-14 flex flex-wrap items-center gap-8';

const LOOK = cn('press-motion enabled:active:scale-96', PINK_FOCUS);

const PressButton = ({ isCareful, ...rest }: SoftButtonProps & { isCareful?: boolean }) =>
  isCareful ? <CarefulButton className={LOOK} {...rest} /> : <SoftButton className={LOOK} {...rest} />;

export function Decision({ approval, botName }: { approval: Approval; botName: string }) {
  const { requestId, rule } = approval;
  const offer = rule ? undefined : approval.offer;
  const [isRuleOpen, setIsRuleOpen] = useKeptState(`rule-open-${requestId}`, false);
  const [decided, setDecided] = useState(0);
  const { answer } = useAnswer();

  async function decide(resolution: number) {
    if (decided) return;
    setDecided(resolution);
    const isSent = await answer('decide', () =>
      callBrok('approve', { requestId, also: [], resolution }, doneSchema),
    );
    if (!isSent) setDecided(0);
  }

  return (
    <>
      <div className={BUTTONS}>
        <PressButton isCareful look="primary" disabled={decided === ALLOW} onClick={() => decide(ALLOW)}>
          Allow
        </PressButton>
        <PressButton disabled={decided === DENY} onClick={() => decide(DENY)}>
          Deny
        </PressButton>
        {offer && (
          <QuietButton aria-expanded={isRuleOpen} onClick={() => setIsRuleOpen(!isRuleOpen)}>
            From now on…
          </QuietButton>
        )}
      </div>
      {offer && (
        <RuleFold
          offer={offer}
          requestId={requestId}
          botName={botName}
          isOpen={isRuleOpen}
          onClose={() => setIsRuleOpen(false)}
        />
      )}
    </>
  );
}

interface RuleFoldProps {
  offer: RuleOffer;
  requestId: string;
  botName: string;
  isOpen: boolean;
  onClose: () => void;
}

function RuleFold({ offer, requestId, botName, isOpen, onClose }: RuleFoldProps) {
  const [choice, setChoice] = useKeptState(`rule-choice-${requestId}`, firstChoice(offer));
  const { sending, answer } = useAnswer();
  const keep = () => answer('keep', () => callBrok('rule-keep', { requestId, ...choice }, doneSchema));
  return (
    <div className={cn('grid hidden-list-motion', isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
      <div
        inert={!isOpen}
        className={cn(
          'min-h-0 overflow-hidden',
          isOpen ? 'visible hidden-rows-open-motion opacity-100' : 'invisible hidden-rows-motion opacity-0',
        )}
      >
        <div className="mt-18 border-0 border-t border-solid border-track-soft pt-14 pe-2 pb-3">
          <p className="m-0 text-tail-left text-text-quiet">Click the pink words to change them.</p>
          <RuleSentence
            offer={offer}
            choice={choice}
            botName={botName}
            onTurn={part => setChoice(turn(offer, choice, part))}
          />
          <div className={BUTTONS}>
            <PressButton isCareful look="primary" disabled={!!sending} onClick={keep}>
              Keep this rule
            </PressButton>
            <QuietButton onClick={onClose}>Not now</QuietButton>
          </div>
        </div>
      </div>
    </div>
  );
}
