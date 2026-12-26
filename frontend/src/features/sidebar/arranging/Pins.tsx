import { cn } from '@/lib/cn.ts';
import { RowFace } from '../RowFace.tsx';
import type { SidebarBot } from '../sidebar.ts';

const FACE_SIZE = 44;

interface PinsProps {
  bots: SidebarBot[];
  mainBot: string;
  openBot: string;
  heldBot: string;
  onOpenBot: (botId: string) => void;
}

export function Pins({ bots, mainBot, openBot, heldBot, onOpenBot }: PinsProps) {
  if (!bots.length)
    return <p className="m-0 px-10 py-9 text-label text-dim">Drag a Bot here to keep it at the top</p>;
  return (
    <div className="grid grid-cols-3 gap-4 py-4">
      {bots.map(bot => (
        <Pin
          key={bot.id}
          bot={bot}
          mainBot={mainBot}
          isOpen={bot.id === openBot}
          isHeld={bot.id === heldBot}
          onClick={() => onOpenBot(bot.id)}
        />
      ))}
    </div>
  );
}

interface PinProps {
  bot: SidebarBot;
  mainBot: string;
  isOpen: boolean;
  isHeld: boolean;
  onClick: () => void;
}

const Pin = ({ bot, mainBot, isOpen, isHeld, onClick }: PinProps) => (
  <button
    type="button"
    data-agent={bot.id}
    data-pin=""
    title={bot.name}
    aria-current={isOpen || undefined}
    onClick={onClick}
    className={cn(
      'grid min-w-0 sidebar-row-motion justify-items-center gap-5 rounded-panel px-2 pt-8 pb-6 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-pink-soft active:scale-96 motion-reduce:scale-100!',
      isOpen ? 'bg-fill around-open-row' : 'hover:bg-fill-faint hover:around-row',
      isHeld && 'opacity-25',
    )}
  >
    <RowFace bot={bot} mainBot={mainBot} size={FACE_SIZE} />
    <b className="max-w-full truncate text-label font-medium">{bot.name}</b>
  </button>
);
