import { Face } from '@/components/Face.tsx';
import { cn } from '@/lib/cn.ts';
import type { TeamMember } from '@/lib/team.ts';

interface BotPickerProps {
  bots: TeamMember[];
  mainBot: string;
  chosen: string;
  onChoose: (botId: string) => void;
}

export function BotPicker({ bots, mainBot, chosen, onChoose }: BotPickerProps) {
  return (
    <div role="group" aria-label="Whose rules" className="mt-20 -ms-6 flex flex-wrap gap-4">
      {bots.map(bot => {
        const isChosen = bot.id === chosen;
        return (
          <button
            key={bot.id}
            type="button"
            aria-pressed={isChosen}
            onClick={() => onChoose(bot.id)}
            className={cn(
              'rule-owner-motion flex min-h-44 max-w-240 items-center gap-8 rounded-field ps-6 pe-10',
              'text-detail font-medium hover:text-brightest active:scale-96',
              isChosen ? 'text-brightest' : 'text-dim',
            )}
          >
            <span className={cn('rule-owner-face-motion flex-none', isChosen ? 'scale-112' : 'opacity-45')}>
              <Face bot={bot} mainBot={mainBot} size={30} />
            </span>
            <span className="truncate">{bot.name}</span>
          </button>
        );
      })}
    </div>
  );
}
