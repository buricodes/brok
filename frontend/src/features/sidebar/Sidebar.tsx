import { useRef } from 'react';
import { cn } from '@/lib/cn.ts';
import { BotRow } from './BotRow.tsx';
import { HiddenBots } from './HiddenBots.tsx';
import { Count, PlaceRow } from './PlaceRow.tsx';
import { PLACES } from './places.tsx';
import type { SidebarNews } from './sidebar.ts';
import { useSettledRows } from './useSettledRows.ts';

interface SidebarProps {
  news: SidebarNews;
  onOpenPlace: (place: string) => void;
  onOpenBot: (botId: string) => void;
  onToggleHidden: () => void;
  onShowAgain: (botId: string) => void;
}

export function Sidebar({ news, onOpenPlace, onOpenBot, onToggleHidden, onShowAgain }: SidebarProps) {
  const { bots, mainBot, place, isHiddenOpen } = news;
  const list = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLDivElement>(null);
  useSettledRows(list, pill, news);
  const hidden = bots.filter(bot => bot.isHidden);
  return (
    <div ref={list}>
      <div
        ref={pill}
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-12 top-0 rounded-row bg-fill opacity-0 data-gliding:open-row-motion data-shown:opacity-100 motion-reduce:transition-none"
      />
      {PLACES.map(row => (
        <PlaceRow
          key={row.place}
          {...row}
          isOpen={place === row.place}
          onClick={() => onOpenPlace(row.place)}
        >
          <Badge place={row.place} news={news} />
        </PlaceRow>
      ))}
      <div className="h-10" />
      {bots
        .filter(bot => !bot.isHidden)
        .map(bot => (
          <BotRow
            key={bot.id}
            bot={bot}
            mainBot={mainBot}
            isOpen={place === bot.id}
            onClick={() => onOpenBot(bot.id)}
          />
        ))}
      {hidden.length > 0 && (
        <HiddenBots
          bots={hidden}
          mainBot={mainBot}
          isOpen={isHiddenOpen}
          {...{ onToggleHidden, onOpenBot, onShowAgain }}
        />
      )}
    </div>
  );
}

function Badge({ place, news }: { place: string; news: SidebarNews }) {
  if (place === 'tasks') return news.tasks > 0 && <Count>{news.tasks}</Count>;
  if (place === 'inbox') return news.inbox > 0 && <Count>{news.inbox}</Count>;
  if (place !== 'meeting' || !news.meeting) return null;
  const { clock, isPaused } = news.meeting;
  return (
    <span className="ms-auto flex items-center gap-7 text-label leading-20 tabular-nums">
      <i
        className={cn(
          'size-8 flex-none rounded-half',
          isPaused ? 'bg-disabled' : 'animate-recording bg-red motion-reduce:animate-none',
        )}
      />
      <span>{clock}</span>
    </span>
  );
}
