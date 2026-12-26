import type { ReactNode } from 'react';
import type { MessageReaction } from '@shared/reactions.ts';
import { MessageId } from '@/components/formattedText/MessageId.ts';
import { PostableMessage } from '@/components/formattedText/PostableMessage.ts';
import type { ChatAround } from '../chat.ts';
import { FollowUps } from './FollowUps.tsx';
import { MessageActions } from './MessageActions.tsx';
import { MessageRow } from './MessageRow.tsx';
import { BotBubble } from './Bubble.tsx';
import { AfterReaction } from './reactions/AfterReaction.tsx';
import { OwnReaction } from './reactions/ReactionChip.tsx';
import { ReactionTray } from './reactions/ReactionTray.tsx';
import { useReaction } from './reactions/useReaction.ts';
import { isAboutX } from './aboutX.ts';

interface BotMessageProps {
  rowId: string;
  text: string;
  writer: string;
  reaction?: MessageReaction;
  isStreaming?: boolean;
  isLatest: boolean;
  isReading: boolean;
  around: ChatAround;
  children?: ReactNode;
}

export function BotMessage(props: BotMessageProps) {
  const { rowId, text, reaction, isStreaming, isLatest, around, children } = props;
  const isFinished = !isStreaming && !!text.trim();
  const reacting = useReaction(rowId, reaction);
  const isPostable = !isStreaming && !around.bot.isRoom && isAboutX(text);

  return (
    <MessageRow>
      {children}
      <PostableMessage value={isPostable ? rowId : ''}>
        <MessageId value={rowId}>
          <BotBubble text={text} isStreaming={isStreaming} />
        </MessageId>
      </PostableMessage>
      {reaction && <OwnReaction emoji={reaction.emoji} onRemove={() => reacting.put(reaction.emoji)} />}
      {isFinished && (
        <>
          <UnderTheMessage {...props} reacting={reacting} />
          {isLatest && <FollowUps botId={around.bot.id} rowId={rowId} />}
        </>
      )}
    </MessageRow>
  );
}

interface UnderTheMessageProps extends BotMessageProps {
  reacting: ReturnType<typeof useReaction>;
}

function UnderTheMessage({
  rowId,
  text,
  writer,
  reaction,
  isReading,
  around,
  reacting,
}: UnderTheMessageProps) {
  if (reacting.isChoosing)
    return (
      <div className="mt-2 h-28">
        <ReactionTray chosen={reaction?.emoji} onChoose={reacting.put} onLeave={reacting.leave} />
      </div>
    );
  return (
    <>
      <MessageActions
        rowId={rowId}
        text={text}
        isRoom={around.bot.isRoom}
        isReading={isReading}
        isBackFromReacting={reacting.wasChoosing}
        onReact={reacting.choose}
      />
      {reaction && reacting.isFresh && (
        <AfterReaction reaction={reaction} botName={writer} onExplain={reacting.explain} />
      )}
    </>
  );
}
