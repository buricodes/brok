import type { RowBody } from '@shared/chat.ts';
import type { ChatAround } from '../chat.ts';
import { BotBubble, OwnBubble } from './Bubble.tsx';
import { BotReaction } from './reactions/ReactionChip.tsx';
import { From, MessageRow } from './MessageRow.tsx';
import { Sent } from './Sent.tsx';
import { shownWords, splitQuotes } from './userWords.ts';

interface OwnMessageProps {
  body: RowBody;
  around: ChatAround;
}

export function OwnMessage({ body, around }: OwnMessageProps) {
  const { fromAgent, sent, waiting, reaction, content = '' } = body;
  if (body.replyTo) return null;
  if (fromAgent)
    return (
      <MessageRow>
        <From mate={around.team.find(({ id }) => id === fromAgent.id)} mainBot={around.mainBot}>
          {`From ${fromAgent.name}`}
        </From>
        <BotBubble text={content} />
      </MessageRow>
    );
  return (
    <MessageRow isOwn>
      {sent ? <Sent sent={sent} /> : <Words words={shownWords(content)} />}
      {reaction && <BotReaction emoji={reaction.emoji} bot={around.bot} mainBot={around.mainBot} />}
      {waiting && around.isLive && (
        <div className="mt-4 me-6 text-end text-label leading-22 text-text-quiet">
          {`${around.bot.name} reads this when its current step ends`}
        </div>
      )}
    </MessageRow>
  );
}

function Words({ words }: { words: string }) {
  const { quotes, rest } = splitQuotes(words);
  if (!words) return null;
  return (
    <OwnBubble>
      {quotes.map((quote, place) => (
        <div
          key={place}
          className="-mt-1 mb-6 line-clamp-3 border-0 border-s-3 border-solid border-pink-mid ps-9 text-small whitespace-normal text-text-soft"
        >
          {quote}
        </div>
      ))}
      {rest}
    </OwnBubble>
  );
}
