import { cn } from '@/lib/cn.ts';
import { Row } from './Row.tsx';
import { RowFace } from './RowFace.tsx';
import type { SidebarBot } from './sidebar.ts';

const DRAFT_LENGTH = 30;

interface BotRowProps {
  bot: SidebarBot;
  mainBot: string;
  isOpen: boolean;
  isHeld?: boolean;
  onClick: () => void;
}

export function BotRow({ bot, mainBot, isOpen, isHeld, onClick }: BotRowProps) {
  const isWorking = bot.state === 'work';
  const note = isWorking ? 'Working…' : bot.draft && `Draft: ${bot.draft.slice(0, DRAFT_LENGTH)}`;
  return (
    <Row
      data-agent={bot.id}
      onClick={onClick}
      isOpen={isOpen}
      className={cn(
        'min-h-54 rounded-row p-8',
        isOpen ? 'around-open-row' : 'hover:around-row',
        isHeld && 'opacity-25',
      )}
    >
      <RowFace bot={bot} mainBot={mainBot} />
      <div className="min-w-0 flex-1">
        <b className="block truncate text-control leading-20 font-medium">{bot.name}</b>
        {note && (
          <small
            className={cn(
              'block truncate text-label leading-16',
              isWorking ? 'text-pink-soft' : 'text-text-quiet',
            )}
          >
            {note}
          </small>
        )}
      </div>
    </Row>
  );
}
