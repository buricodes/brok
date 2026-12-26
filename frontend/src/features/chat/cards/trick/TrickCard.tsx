import { memo } from 'react';
import { trickSchema, type Trick } from '@shared/askCards.ts';
import { SoftButton } from '@/components/SoftButton.tsx';
import { TeamFace } from '@/components/TeamFace.tsx';
import { callBrok } from '@/lib/api.ts';
import { cn } from '@/lib/cn.ts';
import { doneSchema } from '@/lib/saving.ts';
import { useKeptState } from '@/lib/useKeptState.ts';
import type { CardProps } from '../Card.tsx';
import { CarefulButton } from '../CarefulButton.tsx';
import { useAnswer } from '../useAnswer.ts';
import { useIsNew } from '../shared/useIsNew.ts';
import { useSmoothHeight } from '../useSmoothHeight.ts';
import { noteOf, titleOf } from './trickWords.ts';

const GREETING_MS = 1500;

export const TrickCard = memo(function TrickCard({ row, around }: CardProps) {
  const { bot, mainBot } = around;
  const card = useSmoothHeight();
  const isNew = useIsNew(row.id, row.b.timestampMs, GREETING_MS);
  const { answer } = useAnswer();
  const { data: trick } = trickSchema.safeParse(row.b.message?.trick);
  const [isShown, setIsShown] = useKeptState<boolean | null>(`trick-${row.id}`, null);
  if (!trick) return null;
  const { status, host } = trick;
  const isOpen = isShown ?? status === 'ask';
  function reply(act: 'block' | 'ok' | 'undo') {
    setIsShown(act === 'undo');
    void answer(act, () => callBrok('trick', { id: row.id, act }, doneSchema));
  }
  return (
    <div ref={card} className="my-18 max-w-600 pt-10 pb-2 motion-reduce:**:animate-none!">
      <div key={status} className="flex items-center gap-14">
        <div className={cn('size-44 flex-none', isNew && 'animate-shy')}>
          <TeamFace mate={bot} mainBot={mainBot} size={44} />
        </div>
        <div>
          <h4
            className={cn(
              'm-0 text-heading font-semibold tracking-ask text-balance wrap-anywhere',
              isNew && 'animate-trick-in',
            )}
          >
            {titleOf(trick, bot.name)}
          </h4>
          {host && (
            <p
              className={cn(
                'mx-0 mt-2 mb-0 text-update-notes wrap-anywhere text-dim',
                isNew && 'animate-trick-site',
              )}
            >
              {host}
            </p>
          )}
        </div>
      </div>
      <div key={`body-${status}`} className={cn('ms-58', isNew && 'animate-trick-body')}>
        <Orders trick={trick} isOpen={isOpen} />
        <p role="status" className="mx-0 mt-12 mb-0 text-option wrap-anywhere text-legend">
          {noteOf(trick, bot.name)}
        </p>
        <div className="mt-12 flex flex-wrap gap-8">
          {status === 'ask' ? (
            <>
              {host && (
                <SoftButton look="primary" onClick={() => reply('block')}>
                  Never open this site again
                </SoftButton>
              )}
              <CarefulButton onClick={() => reply('ok')}>It is harmless, read on</CarefulButton>
            </>
          ) : (
            <CarefulButton onClick={() => reply('undo')}>Undo</CarefulButton>
          )}
          <button
            type="button"
            aria-expanded={isOpen}
            onClick={() => setIsShown(!isOpen)}
            className="min-h-32 rounded-segment px-6 text-detail leading-22 text-muted hover:text-brightest"
          >
            {isOpen ? 'Hide what it said' : 'Show what it said'}
          </button>
        </div>
      </div>
    </div>
  );
});

interface OrdersProps {
  trick: Trick;
  isOpen: boolean;
}

const Orders = ({ trick: { before, hit, after }, isOpen }: OrdersProps) => (
  <div className={cn('grid hidden-list-motion', isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
    <div
      inert={!isOpen}
      className={cn(
        'overflow-hidden',
        isOpen ? 'visible hidden-rows-open-motion opacity-100' : 'invisible hidden-rows-motion opacity-0',
      )}
    >
      <p className="mx-0 mt-12 mb-0 text-changed wrap-anywhere text-caption">
        {`“${before && `${before} `}`}
        <mark className="bg-transparent text-text underline decoration-pink decoration-wavy decoration-[1.5px] underline-offset-5">
          {hit}
        </mark>
        {`${after && ` ${after}`}”`}
      </p>
    </div>
  </div>
);
