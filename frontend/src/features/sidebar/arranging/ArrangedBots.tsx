import type { PropsWithChildren, RefObject } from 'react';
import type { BotPlace } from '@shared/arrangement.ts';
import { TeamFace } from '@/components/TeamFace.tsx';
import { cn } from '@/lib/cn.ts';
import { BotRow } from '../BotRow.tsx';
import type { SidebarBot, SidebarNews } from '../sidebar.ts';
import { BotGroup } from './BotGroup.tsx';
import { Pins } from './Pins.tsx';
import { sectionsOf } from './sections.ts';
import { LIST, TOP, useBotDrag } from './useBotDrag.ts';

const FACE_SIZE = 52;

export interface ArrangingActions {
  onOpenBot: (botId: string) => void;
  onPlaceBot: (botId: string, place: BotPlace) => void;
  onFoldGroup: (groupId: string, isClosed: boolean) => void;
}

export function ArrangedBots({ news, ...actions }: { news: SidebarNews } & ArrangingActions) {
  const { bots, mainBot, place, arrangement } = news;
  const { onOpenBot, onPlaceBot, onFoldGroup } = actions;
  const { top, list, groups } = sectionsOf(bots, arrangement);
  const { flyer, handlers, botId: heldBot, zone: zoneUnder } = useBotDrag(onPlaceBot);
  const row = (bot: SidebarBot, isTuckedAway = false) => (
    <BotRow
      key={bot.id}
      bot={bot}
      mainBot={mainBot}
      isOpen={place === bot.id && !isTuckedAway}
      isHeld={heldBot === bot.id}
      onClick={() => onOpenBot(bot.id)}
    />
  );
  return (
    <div {...handlers}>
      <DropZone zone={TOP} isOver={zoneUnder === TOP} className="mt-10">
        <Pins bots={top} mainBot={mainBot} openBot={place} heldBot={heldBot} onOpenBot={onOpenBot} />
      </DropZone>
      <DropZone zone={LIST} isOver={zoneUnder === LIST} className="min-h-10">
        {list.map(bot => row(bot))}
      </DropZone>
      {groups.map(group => (
        <DropZone key={group.id} zone={group.id} isOver={zoneUnder === group.id}>
          <BotGroup group={group} mainBot={mainBot} onFold={() => onFoldGroup(group.id, !group.isClosed)}>
            {group.bots.map(bot => row(bot, group.isClosed))}
          </BotGroup>
        </DropZone>
      ))}
      <Flyer ref={flyer} bot={bots.find(({ id }) => id === heldBot)} mainBot={mainBot} />
    </div>
  );
}

interface DropZoneProps extends PropsWithChildren {
  zone: string;
  isOver: boolean;
  className?: string;
}

const DropZone = ({ zone, isOver, className, children }: DropZoneProps) => (
  <div
    data-zone={zone}
    className={cn('drop-zone-motion rounded-panel', isOver && 'bg-drop-zone shadow-drop-zone', className)}
  >
    {children}
  </div>
);

interface FlyerProps {
  ref: RefObject<HTMLDivElement | null>;
  bot: SidebarBot | undefined;
  mainBot: string;
}

const Flyer = ({ ref, bot, mainBot }: FlyerProps) => (
  <div ref={ref} aria-hidden="true" className="pointer-events-none fixed top-0 left-0 z-50">
    {bot && (
      <div className="relative -mt-26 -ml-26 size-52 animate-pick-up drop-shadow-flyer">
        <TeamFace mate={bot} mainBot={mainBot} size={FACE_SIZE} isStill />
      </div>
    )}
  </div>
);
