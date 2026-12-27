import { useState } from 'react';
import type { RowBody } from '@shared/chat.ts';
import type { Check } from '@shared/checks.ts';
import type { ChatAround } from '../chat.ts';
import { BotBubble, OwnBubble } from './Bubble.tsx';
import { AskedWords } from '../check/AskedWords.tsx';
import { CheckResult } from '../check/CheckResult.tsx';
import { BotReaction } from './reactions/ReactionChip.tsx';
import { From, MessageRow } from './MessageRow.tsx';
import { Sent } from './Sent.tsx';
import { shownWords, splitQuotes } from './userWords.ts';

interface OwnMessageProps {
  rowId: string;
  body: RowBody;
  around: ChatAround;
}

export function OwnMessage({ rowId, body, around }: OwnMessageProps) {
  const { fromAgent, sent, waiting, reaction, check, content = '', timestampMs = 0 } = body;
  const [pointed, setPointed] = useState(-1);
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
      {sent ? (
        <Sent sent={sent} />
      ) : (
        <Words words={shownWords(content)} check={check} pointed={pointed} onPoint={setPointed} />
      )}
      {reaction && <BotReaction emoji={reaction.emoji} bot={around.bot} mainBot={around.mainBot} />}
      {waiting && around.isLive && (
        <div className="mt-4 me-6 text-end text-label leading-22 text-text-quiet">
          {`${around.bot.name} reads this when its current step ends`}
        </div>
      )}
      {check && <CheckResult {...{ rowId, check, pointed, around }} writtenAt={timestampMs} />}
    </MessageRow>
  );
}

interface WordsProps {
  words: string;
  check?: Check;
  pointed: number;
  onPoint: (wish: number) => void;
}

function Words({ words, check, pointed, onPoint }: WordsProps) {
  const { quotes, rest } = splitQuotes(words);
  if (!words) return null;
  return (
    <OwnBubble>
      {quotes.map((quote, place) => (
        <div
          key={place}
          className="-mt-1 mb-6 line-clamp-3 border-0 border-s-3 border-solid border-own-bar ps-9 text-small whitespace-normal opacity-70"
        >
          {quote}
        </div>
      ))}
      {check ? <AskedWords words={rest} wishes={check.wishes} chosen={pointed} onPoint={onPoint} /> : rest}
    </OwnBubble>
  );
}
