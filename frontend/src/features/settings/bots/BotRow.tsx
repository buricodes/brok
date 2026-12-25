import type { BotSettings } from '@shared/bots.ts';
import { Face } from '@/components/Face.tsx';
import { Fold } from '@/components/Fold.tsx';
import { Icon } from '@/components/Icon.tsx';
import { cn } from '@/lib/cn.ts';
import { BotDetails } from './BotDetails.tsx';
import { botInWords } from './choices.ts';
import type { BotActions } from './useBots.ts';

interface BotRowProps {
  bot: BotSettings;
  mainBot: string;
  isPaused: boolean;
  isOpen: boolean;
  actions: BotActions;
  onToggle: () => void;
  onChangeModel: () => void;
  onSaid: (message: string) => void;
}

export function BotRow({
  bot,
  mainBot,
  isPaused,
  isOpen,
  actions,
  onToggle,
  onChangeModel,
  onSaid,
}: BotRowProps) {
  return (
    <div className="border-b border-rule last:border-b-0">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={onToggle}
        className="flex min-h-60 w-full items-center gap-14"
      >
        <Face bot={bot} mainBot={mainBot} size={34} />
        <span className="min-w-0 flex-1">
          <b className="font-strong">{bot.name}</b>
          <small className="block truncate text-note text-dim">{botInWords(bot, isPaused)}</small>
        </span>
        <span
          className={cn(
            'transition-transform duration-250 ease-glide',
            isOpen && 'transform-[rotate(180deg)]',
          )}
        >
          <Icon name="chevron" className="size-14" />
        </span>
      </button>
      <Fold isOpen={isOpen}>
        <BotDetails
          bot={bot}
          isMain={bot.id === mainBot}
          actions={actions}
          onChangeModel={onChangeModel}
          onSaid={onSaid}
        />
      </Fold>
    </div>
  );
}
