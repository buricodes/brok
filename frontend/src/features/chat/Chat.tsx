import { useMemo, useState } from 'react';
import { Arrivals, ArrivalsContext } from '@/components/formattedText/Arrivals.ts';
import type { ChatAround, ChatNews } from './chat.ts';
import { ChatToolsProvider } from './chatTools.ts';
import { EmptyChat } from './empty/EmptyChat.tsx';
import { KeepPlace } from './list/KeepPlace.tsx';
import { Line } from './list/Line.tsx';
import { useLinkedPages, useLinkNews } from './links/useLinkedPages.ts';
import { chatLines, type ChatLine } from './list/chatLines.ts';
import { lastReplyIn, lastStallIn } from './list/latest.ts';

const NO_LINES: ChatLine[] = [];

interface ChatProps {
  news: ChatNews;
  onOpened: () => void;
  onDrawn: () => void;
}

export function Chat({ news, ...marks }: ChatProps) {
  const [arrivals] = useState(() => new Arrivals());
  useLinkNews();
  return (
    <ChatToolsProvider value={news.tools}>
      <KeepPlace {...marks} arrivals={arrivals} visit={news.visit} firstRow={news.rows[0]?.id ?? ''}>
        <ArrivalsContext value={arrivals}>
          <Lines news={news} />
        </ArrivalsContext>
      </KeepPlace>
    </ChatToolsProvider>
  );
}

function Lines({ news }: { news: ChatNews }) {
  const { bot, mainBot, team, rows, isLive, reading, userName, tools, handOff, answers, hasMore, isBlank } =
    news;
  const around = useMemo<ChatAround>(
    () => ({ bot, mainBot, team, isLive, userName, tools, handOff, answers }),
    [bot, mainBot, team, isLive, userName, tools, handOff, answers],
  );
  const lines = useMemo(() => chatLines(rows, { isLive, hasMore }), [rows, isLive, hasMore]);
  useLinkedPages(isBlank ? NO_LINES : lines);
  if (isBlank) return null;
  if (!rows.length) return <EmptyChat bot={bot} mainBot={mainBot} />;
  const lastReply = isLive || bot.isRoom ? '' : lastReplyIn(rows);
  const lastStall = isLive ? lastStallIn(rows) : '';
  return lines.map(line => (
    <div key={line.key} data-line={line.key} className="contents">
      <Line line={line} {...{ around, lastReply, lastStall, reading }} />
    </div>
  ));
}
