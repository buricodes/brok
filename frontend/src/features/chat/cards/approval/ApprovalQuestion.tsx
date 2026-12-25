import type { Approval } from '@shared/approval.ts';
import type { ChatRow } from '@shared/chat.ts';
import { TeamFace } from '@/components/TeamFace.tsx';
import { cn } from '@/lib/cn.ts';
import type { ChatBot } from '../../chat.ts';
import { useIsNew } from '../shared/useIsNew.ts';
import { Decision } from './Decision.tsx';
import { KeptRule } from './KeptRule.tsx';
import { PINK_FOCUS } from './QuietButton.tsx';

const GREETING_MS = 900;
const ARRIVAL =
  '*:animate-lift *:nth-2:[animation-delay:50ms] *:nth-3:[animation-delay:90ms] *:nth-4:[animation-delay:120ms]';

function outcomeOf({ status = '', rule }: Approval, name: string) {
  if (status === 'expired') return 'No longer needed.';
  if (rule) return '';
  if (status === 'approved') return 'Allowed this once.';
  if (status === 'always') return 'Allowed from now on.';
  return status === 'denied' ? `Not allowed. ${name} will find another way or ask you.` : '';
}

interface ApprovalQuestionProps {
  row: ChatRow;
  approval: Approval;
  isOpen: boolean;
  bot: ChatBot;
  mainBot: string;
}

export function ApprovalQuestion({ row, approval, isOpen, bot, mainBot }: ApprovalQuestionProps) {
  const isNew = useIsNew(row.id, row.b.timestampMs, GREETING_MS) && isOpen;
  const { title, cardDescription, command } = approval;
  const outcome = outcomeOf(approval, bot.name);
  return (
    <div className="my-14 flex items-start gap-14 pt-10 pb-2 motion-reduce:**:animate-none!">
      <div className={cn('mt-1 size-32 flex-none max-[641px]:hidden', isNew && 'animate-lift')}>
        <TeamFace mate={bot} mainBot={mainBot} size={32} />
      </div>
      <div className={cn('max-w-560 min-w-0 flex-1 text-approval', isNew && ARRIVAL)}>
        <h4
          className={cn(
            'm-0 text-body font-semibold text-pretty wrap-anywhere transition-colors duration-200 ease-[ease]',
            !isOpen && 'text-text-soft',
          )}
        >
          {title || 'Can I do this?'}
        </h4>
        {cardDescription && cardDescription !== title && (
          <p className="m-0 wrap-anywhere text-text-soft">{cardDescription}</p>
        )}
        {command && (
          <code
            tabIndex={0}
            className={cn(
              'mt-8 block overflow-auto overscroll-contain font-mono text-helper-small whitespace-pre-wrap wrap-anywhere select-text',
              isOpen ? 'max-h-160 text-caption' : 'max-h-58 text-text-quiet',
              PINK_FOCUS,
            )}
          >
            {command}
          </code>
        )}
        {isOpen && <Decision approval={approval} botName={bot.name} />}
        {!isOpen && outcome && (
          <p role="status" className="mx-0 mt-10 mb-0 animate-lift-row wrap-anywhere text-text">
            {outcome}
          </p>
        )}
        <KeptRule approval={approval} bot={bot} rowId={row.id} />
      </div>
    </div>
  );
}
