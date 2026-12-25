import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { TeamFace, type TeamMate } from '@/components/TeamFace.tsx';
import { cn } from '@/lib/cn.ts';
import type { SideTab } from '../side/index.ts';
import { fadeIn } from './fadeIn.ts';
import { TopIcon } from './TopIcon.tsx';

export interface TopBarNews {
  bot: (TeamMate & { isRoom: boolean }) | null;
  mainBot: string;
  isLive: boolean;
  place: 'chat' | 'page' | 'frame';
  side: string;
  arrival: number;
}

const HEIGHTS = { chat: 'h-60', page: 'h-40', frame: 'h-20' };
const GLASS = 'border border-solid border-line bg-page-glass hover:bg-raised';

interface TopBarProps {
  news: TopBarNews;
  onName: (button: HTMLElement) => void;
  onBrain: () => void;
  onSide: (side: SideTab) => void;
}

export function TopBar({ news, onName, onBrain, onSide }: TopBarProps) {
  const bot = news.place === 'chat' ? news.bot : null;
  return (
    <>
      <div
        id="topbar"
        className={cn(
          'window-drag pointer-events-none absolute inset-x-0 top-0 z-5 flex items-center justify-center gap-8 *:pointer-events-auto',
          HEIGHTS[news.place],
        )}
      >
        {bot && <Names news={news} bot={bot} onName={onName} onBrain={onBrain} />}
      </div>
      <div id="topright" className="absolute top-11 right-16 z-5 flex gap-8">
        {bot && <Sides bot={bot} open={news.side} onSide={onSide} />}
      </div>
    </>
  );
}

type NamesProps = Omit<TopBarProps, 'onSide'> & { bot: TeamMate };

function Names({ news, bot, onName, onBrain }: NamesProps) {
  const { mainBot, isLive, arrival } = news;
  const button = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (arrival) fadeIn(button.current);
  }, [arrival]);
  return (
    <>
      <button
        ref={button}
        type="button"
        id="identBtn"
        onClick={event => onName(event.currentTarget)}
        className={cn(
          GLASS,
          'inline-flex items-center gap-8 rounded-full py-7 ps-8 pe-14 text-control font-medium backdrop-blur-bar',
        )}
      >
        <span className="size-24 flex-none">
          <TeamFace mate={bot} mainBot={mainBot} size={24} isBusy={isLive} />
        </span>
        <span>{bot.name}</span>
        {isLive && <Working />}
        <TopIcon name="open" className="size-12 text-text-quiet" />
      </button>
      {bot.id === mainBot && (
        <button
          type="button"
          onClick={onBrain}
          className={cn(
            GLASS,
            'inline-flex h-38 items-center justify-center gap-6 rounded-full px-14 text-control leading-22 font-medium backdrop-blur-bar',
          )}
        >
          <TopIcon name="brain" className="size-15" />
          Brain
        </button>
      )}
    </>
  );
}

const Working = () => (
  <span className="inline-flex items-center gap-5 text-label leading-20 font-working text-green">
    <i className="size-6 animate-working-dot rounded-small bg-green" />
    Working
  </span>
);

interface SidesProps {
  bot: TeamMate & { isRoom: boolean };
  open: string;
  onSide: (side: SideTab) => void;
}

const Sides = ({ bot, open, onSide }: SidesProps) => (
  <>
    {!bot.isRoom && (
      <SideButton side="computer" open={open} onOpen={onSide} title={`${bot.name}'s computer`}>
        <TopIcon name="computer" className="size-18" />
      </SideButton>
    )}
    <SideButton side="info" open={open} onOpen={onSide} title={`About ${bot.name}`}>
      <TopIcon name="info" className="size-18" />
    </SideButton>
  </>
);

interface SideButtonProps {
  side: SideTab;
  open: string;
  onOpen: (side: SideTab) => void;
  title: string;
  children: ReactNode;
}

const SideButton = ({ side, open, onOpen, title, children }: SideButtonProps) => (
  <button
    type="button"
    data-side={side}
    onClick={() => onOpen(side)}
    title={title}
    className={cn(
      'grid size-38 place-items-center rounded-half border border-solid border-line text-text hover:bg-raised',
      side === open ? 'bg-raised' : 'bg-page-glass',
    )}
  >
    {children}
  </button>
);
