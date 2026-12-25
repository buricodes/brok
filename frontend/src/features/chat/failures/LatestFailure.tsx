import { useEffect, useState } from 'react';
import type { ChatRow } from '@shared/chat.ts';
import { TeamFace } from '@/components/TeamFace.tsx';
import { cn } from '@/lib/cn.ts';
import { useWindowActions } from '@/lib/windowActions.ts';
import type { ChatAround } from '../chat.ts';
import { useChatTools } from '../chatTools.ts';
import { Details, DetailsButton } from './Details.tsx';
import type { Explained, WayOut } from './explain.ts';
import { FailureButton } from './FailureButton.tsx';
import { RetryButton } from './RetryButton.tsx';

const NEW_FOR_MS = 4000;
const seen = new Set<string>();

function useIsNew({ id, b }: ChatRow) {
  const [isNew] = useState(() => Date.now() - (b.timestampMs ?? 0) < NEW_FOR_MS && !seen.has(id));
  useEffect(() => void seen.add(id), [id]);
  return isNew;
}

interface LatestFailureProps {
  row: ChatRow;
  around: ChatAround;
  text: string;
  explained: Explained;
  canRetry: boolean;
}

export function LatestFailure({ row, around, text, explained, canRetry }: LatestFailureProps) {
  const { bot, mainBot } = around;
  const { title, body, wayOut } = explained;
  const isNew = useIsNew(row);
  const [isOpen, setIsOpen] = useState(false);
  const isRetryFirst = !wayOut || wayOut === 'model';
  const retry = canRetry && <RetryButton botId={bot.id} isMain={isRetryFirst} />;
  return (
    <div role="status" className="flex max-w-560 min-w-0 gap-12 pt-4 pb-2">
      <div className={cn('size-32 flex-none', isNew && 'motion-safe:animate-failure-no')} aria-hidden="true">
        <TeamFace mate={bot} mainBot={mainBot} size={32} />
      </div>
      <div className="min-w-0 flex-1">
        <b className={cn('block font-semibold text-balance', isNew && 'motion-safe:animate-failure-title')}>
          {title}
        </b>
        <p
          className={cn(
            'm-0 mt-1 text-control text-pretty text-text-soft wrap-anywhere',
            isNew && 'motion-safe:animate-failure-words',
          )}
        >
          {body}
        </p>
        <div
          className={cn(
            'mt-10 flex flex-wrap items-center gap-8',
            isNew && 'motion-safe:animate-failure-buttons',
          )}
        >
          {isRetryFirst && retry}
          {wayOut && <WayOutButton wayOut={wayOut} isMain={!isRetryFirst || !canRetry} />}
          {!isRetryFirst && retry}
          <DetailsButton isOpen={isOpen} onToggle={() => setIsOpen(!isOpen)} />
        </div>
        <Details isOpen={isOpen} text={text} />
      </div>
    </div>
  );
}

const WAYS_OUT: Record<WayOut, string> = {
  brain: 'Open settings',
  accounts: 'Switch account',
  fresh: 'New conversation',
  model: 'Choose a model',
};

function WayOutButton({ wayOut, isMain }: { wayOut: WayOut; isMain: boolean }) {
  const { openSettings } = useWindowActions();
  const { startFresh, chooseModel } = useChatTools();
  const actions: Record<WayOut, () => void> = {
    brain: () => openSettings('models'),
    accounts: () => openSettings('keys'),
    fresh: startFresh,
    model: chooseModel,
  };
  return (
    <FailureButton isMain={isMain} onClick={actions[wayOut]}>
      {WAYS_OUT[wayOut]}
    </FailureButton>
  );
}
