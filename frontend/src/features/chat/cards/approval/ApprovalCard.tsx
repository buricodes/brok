import { memo, useEffect } from 'react';
import type { CardProps } from '../Card.tsx';
import { ApprovalQuestion } from './ApprovalQuestion.tsx';
import { DecidedChip } from './DecidedChip.tsx';

const seenOpen = new Set<string>();

export const ApprovalCard = memo(function ApprovalCard({ row, around }: CardProps) {
  const approval = row.b.message?.approval;
  const isOpen = !approval?.status || approval.status === 'pending';
  useEffect(() => {
    if (isOpen) seenOpen.add(row.id);
  }, [isOpen, row.id]);
  if (!approval) return null;
  if (!isOpen && !seenOpen.has(row.id) && !approval.rule) return <DecidedChip approval={approval} />;
  return (
    <ApprovalQuestion
      key={approval.requestId}
      row={row}
      approval={approval}
      isOpen={isOpen}
      bot={around.bot}
      mainBot={around.mainBot}
    />
  );
});
