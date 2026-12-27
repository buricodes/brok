import { memo } from 'react';
import type { ChatRow } from '@shared/chat.ts';
import { isWritten, wordsOf, type ChatAround } from '../chat.ts';
import { BotMessage } from '../messages/BotMessage.tsx';
import { From } from '../messages/MessageRow.tsx';
import { OwnMessage } from '../messages/OwnMessage.tsx';
import { Notice, StuckNotice } from './notes.tsx';

interface RowProps {
  row: ChatRow;
  around: ChatAround;
  isLatest: boolean;
  isStuck: boolean;
  isReading: boolean;
}

const isTold = (row: ChatRow) => isWritten(row) && !row.b.boxRequestId;

export const Row = memo(function Row({ row, around, isStuck, ...rest }: RowProps) {
  const { id, b } = row;
  if (b.kind === 'message' && b.role === 'user')
    return <OwnMessage rowId={row.id} body={b} around={around} />;
  if (isTold(row))
    return (
      <BotMessage
        rowId={id}
        text={wordsOf(row)}
        writer={b.author?.name || around.bot.name}
        reaction={b.reaction}
        isStreaming={b.kind === 'message' && b.isStreaming}
        around={around}
        {...rest}
      >
        <Author row={row} around={around} />
      </BotMessage>
    );
  if (isStuck) return <StuckNotice words={b.text ?? ''} />;
  return b.kind === 'notice' || b.text ? <Notice>{b.text}</Notice> : null;
});

function Author({ row: { b }, around }: { row: ChatRow; around: ChatAround }) {
  const { bot, team, mainBot } = around;
  const { author } = b;
  if (b.kind !== 'message')
    return (
      author && (
        <From mate={team.find(({ id }) => id === author.id)} mainBot={mainBot}>
          {author.name}
        </From>
      )
    );
  return (
    <>
      {bot.isRoom && author && <From>{author.name}</From>}
      {b.aside && <From>{`Quick answer while ${bot.name} works`}</From>}
    </>
  );
}
