import { BotFace } from '@/components/BotFace.tsx';
import { cn } from '@/lib/cn.ts';
import type { TeamMember } from '@/lib/team.ts';

interface EyesOfProps {
  bots: TeamMember[];
  mainBot: string;
  userName: string;
  chosen: string;
  onChoose: (bot: string) => void;
}

const LOOK =
  'flex h-32 max-w-180 items-center gap-7 rounded-pill ps-6 pe-12 text-control text-dim hover:text-text aria-pressed:bg-fill aria-pressed:text-text';

export function EyesOf({ bots, mainBot, userName, chosen, onChoose }: EyesOfProps) {
  return (
    <div role="group" aria-label="See it as" className="-ms-6 mt-14 flex flex-wrap gap-2">
      <button type="button" aria-pressed={!chosen} onClick={() => onChoose('')} className={LOOK}>
        <span
          aria-hidden="true"
          className="grid size-20 flex-none place-items-center rounded-half bg-bar-others text-label font-semibold text-text"
        >
          {[...(userName || 'You')][0]?.toLocaleUpperCase()}
        </span>
        You
      </button>
      {bots.map(bot => (
        <button
          key={bot.id}
          type="button"
          aria-pressed={bot.id === chosen}
          onClick={() => onChoose(bot.id)}
          className={cn(LOOK, 'min-w-0')}
        >
          <BotFace bot={bot} mainBot={mainBot} size={20} />
          <span className="truncate">{bot.name}</span>
        </button>
      ))}
    </div>
  );
}
