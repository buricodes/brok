import { memo } from 'react';
import type { ChatRow } from '@shared/chat.ts';
import type { UsageLimit } from '@shared/simpleCards.ts';
import { useNow } from '@/lib/useNow.ts';
import type { ChatAround } from '../chat.ts';
import { explain } from './explain.ts';
import { LatestFailure } from './LatestFailure.tsx';
import { LimitCard } from './LimitCard.tsx';
import { OldFailure } from './OldFailure.tsx';
import type { Standing } from './standing.ts';

const LOOK_AGAIN_MS = 30_000;

interface FailureRowProps extends Standing {
  row: ChatRow;
  around: ChatAround;
}

const isWaiting = ({ later, sentAt, resetAt }: UsageLimit, now: number) =>
  !!later || !!sentAt || resetAt > now;

export const FailureRow = memo(function FailureRow(props: FailureRowProps) {
  const { row, around, isOpen } = props;
  const now = useNow(LOOK_AGAIN_MS);
  const { limit, timestampMs: failedAt = now } = row.b;
  return (
    <div className="flex flex-col items-start pt-10 pb-2">
      {limit && !around.bot.isRoom && isWaiting(limit, now) ? (
        <LimitCard {...{ rowId: row.id, limit, around, isOpen, failedAt, now }} />
      ) : (
        <Failure {...props} />
      )}
    </div>
  );
});

function Failure({ row, around, isLatest, wasAsked }: FailureRowProps) {
  const text = row.b.text ?? '';
  const explained = explain(text, around.bot.name);
  if (!isLatest) return <OldFailure title={explained.title} text={text} />;
  return (
    <LatestFailure
      {...{ row, around, text, explained }}
      canRetry={wasAsked && !around.bot.isRoom && explained.canRetry}
    />
  );
}
