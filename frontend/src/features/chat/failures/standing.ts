import type { ChatRow } from '@shared/chat.ts';

const FAILURE =
  /^(The Bot hit an error: |Claude Code exited: |No agent found\.|Out of Claude usage on this account: )/;

export interface Standing {
  isLatest: boolean;
  isOpen: boolean;
  wasAsked: boolean;
}

export const isFailureRow = ({ b }: ChatRow) => b.kind === 'notice' && FAILURE.test(b.text ?? '');

const isAsked = ({ b }: ChatRow) => b.kind === 'message' && b.role === 'user' && !b.fromAgent;
const isAnswer = ({ b }: ChatRow) =>
  (b.kind === 'message' && b.role !== 'user') ||
  b.kind === 'send-message' ||
  b.kind === 'tool-call' ||
  !!b.limit;

export function standingOf(rows: ChatRow[], row: ChatRow, isLive: boolean): Standing {
  const place = rows.indexOf(row);
  const later = rows.slice(place + 1);
  return {
    isLatest: !isLive && later.every(other => other.b.kind === 'notice' && !isFailureRow(other)),
    isOpen: !isLive && !row.b.limit?.sentAt && !later.some(isAnswer),
    wasAsked: rows.slice(0, place).some(isAsked),
  };
}
