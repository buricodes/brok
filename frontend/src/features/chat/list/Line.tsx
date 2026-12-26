import { Card, hasCard } from '../cards/Card.tsx';
import type { ChatAround } from '../chat.ts';
import { BotFiles } from '../files/BotFiles.tsx';
import { SentFiles } from '../messages/SentFiles.tsx';
import { LinkPreviews } from '../links/LinkPreviews.tsx';
import type { ChatLine } from './chatLines.ts';
import { FailureRow } from '../failures/FailureRow.tsx';
import { Work } from '../work/Work.tsx';
import { ApproveAll, EarlierMessages, TimeStamp } from './notes.tsx';
import { Row } from './Row.tsx';
import { Thinking } from './Thinking.tsx';

interface LineProps {
  line: ChatLine;
  around: ChatAround;
  lastReply: string;
  lastStall: string;
  reading: string;
}

export function Line({ line, around, lastReply, lastStall, reading }: LineProps) {
  switch (line.kind) {
    case 'earlier':
      return <EarlierMessages />;
    case 'time':
      return <TimeStamp at={line.at} />;
    case 'approve-all':
      return <ApproveAll requests={line.requests} />;
    case 'thinking':
      return <Thinking botId={around.bot.id} />;
    case 'steps':
      return <Work steps={line.steps} isLive={line.isLive} around={around} />;
    case 'failure':
      return <FailureRow row={line.row} around={around} {...line.standing} />;
    case 'links':
      return <LinkPreviews rowId={line.rowId} text={line.text} />;
    case 'row': {
      const { id } = line.row;
      if (hasCard(line.row)) return <Card row={line.row} around={around} />;
      return (
        <Row
          row={line.row}
          around={around}
          isLatest={id === lastReply}
          isStuck={id === lastStall}
          isReading={id === reading}
        />
      );
    }
    case 'bot-files':
      return <BotFiles rows={line.files} around={around} />;
    case 'files':
      return <SentFiles files={line.files} />;
  }
}
