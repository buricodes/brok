import { useState } from 'react';
import type { UsageLimit } from '@shared/simpleCards.ts';
import { useChatTools } from '../chatTools.ts';
import { SoftButton } from '@/components/SoftButton.tsx';
import { TeamFace } from '@/components/TeamFace.tsx';
import { callBrok } from '@/lib/api.ts';
import { cn } from '@/lib/cn.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';
import { useWindowActions } from '@/lib/windowActions.ts';
import type { ChatAround } from '../chat.ts';
import { LINK_BUTTON } from './Details.tsx';
import { clockWords, limitWords, shareLeft } from './limitWords.ts';

interface LimitCardProps {
  rowId: string;
  limit: UsageLimit;
  around: ChatAround;
  isOpen: boolean;
  failedAt: number;
  now: number;
}

export function LimitCard({ rowId, limit, around, isOpen, failedAt, now }: LimitCardProps) {
  const { bot, mainBot } = around;
  const { title, body } = limitWords(limit, bot.name, now);
  const hasButtons = !limit.sentAt && (limit.later || isOpen);
  return (
    <div className="flex w-full max-w-600 items-start gap-14 py-6">
      <div className="relative size-52 flex-none" aria-hidden="true">
        <TimeLeft share={shareLeft(limit, failedAt, now)} />
        <div
          className={cn('limit-face-motion absolute inset-10', !limit.sentAt && 'brightness-80 saturate-35')}
        >
          <TeamFace mate={bot} mainBot={mainBot} size={32} />
        </div>
      </div>
      <div>
        <b role="status" className="block text-body font-semibold">
          {title}
        </b>
        <p className="m-0 mt-2 max-w-limit text-option text-pretty text-text-soft">{body}</p>
        {hasButtons && (
          <LimitButtons {...{ rowId, limit }} botId={bot.id} time={clockWords(limit.resetAt, now)} />
        )}
      </div>
    </div>
  );
}

const TimeLeft = ({ share }: { share: number }) => (
  <svg viewBox="0 0 36 36" className="size-52 -rotate-90 fill-none stroke-[2.6]">
    <circle cx="18" cy="18" r="15.9" className="stroke-connector" />
    <circle
      cx="18"
      cy="18"
      r="15.9"
      strokeLinecap="round"
      strokeDasharray="100"
      style={{ strokeDashoffset: share }}
      className="limit-ring-motion stroke-pink"
    />
  </svg>
);

interface LimitButtonsProps {
  rowId: string;
  limit: UsageLimit;
  botId: string;
  time: string;
}

function LimitButtons({ rowId, limit, botId, time }: LimitButtonsProps) {
  const { note } = useChatTools();
  const { openSettings } = useWindowActions();
  const [sent, setSent] = useState<{ how: string; limit: UsageLimit }>();
  async function choose(how: string) {
    setSent({ how, limit });
    try {
      await callBrok('limit-send', { agentId: botId, rowId, how }, doneSchema);
    } catch (problem) {
      setSent(undefined);
      note(wordsOf(problem));
    }
  }
  const buttonFor = (how: string) => ({
    onClick: () => choose(how),
    disabled: sent?.how === how && sent.limit === limit,
  });
  return (
    <div className="mt-12 flex flex-wrap gap-8">
      {limit.later ? (
        <SoftButton {...buttonFor('cancel')}>Do not send it</SoftButton>
      ) : (
        <SoftButton look="primary" {...buttonFor('later')}>
          {`Send it at ${time}`}
        </SoftButton>
      )}
      {limit.key && <SoftButton {...buttonFor('key')}>Send now with your key</SoftButton>}
      {!limit.later && (
        <button
          type="button"
          onClick={() => openSettings('keys')}
          className={cn(LINK_BUTTON, 'h-32 text-small leading-22 text-text-soft')}
        >
          Switch account
        </button>
      )}
    </div>
  );
}
