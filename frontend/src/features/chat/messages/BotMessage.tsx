import type { ReactNode } from 'react';
import { MessageId } from '@/components/formattedText/MessageId.ts';
import { PostableMessage } from '@/components/formattedText/PostableMessage.ts';
import type { ChatAround } from '../chat.ts';
import { FollowUps } from './FollowUps.tsx';
import { MessageActions } from './MessageActions.tsx';
import { MessageRow } from './MessageRow.tsx';
import { BotBubble } from './Bubble.tsx';
import { isAboutX } from './aboutX.ts';

interface BotMessageProps {
  rowId: string;
  text: string;
  isStreaming?: boolean;
  isLatest: boolean;
  isReading: boolean;
  around: ChatAround;
  children?: ReactNode;
}

export function BotMessage({
  rowId,
  text,
  isStreaming,
  isLatest,
  isReading,
  around,
  children,
}: BotMessageProps) {
  const isPostable = !isStreaming && !around.bot.isRoom && isAboutX(text);
  return (
    <MessageRow>
      {children}
      <PostableMessage value={isPostable ? rowId : ''}>
        <MessageId value={rowId}>
          <BotBubble text={text} isStreaming={isStreaming} />
        </MessageId>
      </PostableMessage>
      {!isStreaming && text.trim() && (
        <>
          <MessageActions rowId={rowId} text={text} isRoom={around.bot.isRoom} isReading={isReading} />
          {isLatest && <FollowUps botId={around.bot.id} rowId={rowId} />}
        </>
      )}
    </MessageRow>
  );
}
