import { BotFace } from '@/components/BotFace.tsx';
import { cn } from '@/lib/cn.ts';
import type { TeamMember } from '@/lib/team.ts';

const MOST_SHOWN = 6;

interface LineFacesProps {
  name: string;
  bots: TeamMember[];
  mainBot: string;
  looking: TeamMember | undefined;
  allowed: string[];
  onToggle: (bot: string, isAllowed: boolean) => void;
}

function facesToShow({ bots, looking, allowed }: Pick<LineFacesProps, 'bots' | 'looking' | 'allowed'>) {
  if (looking) return [looking];
  const allowedFirst = [...bots].sort(
    (a, b) => Number(allowed.includes(b.id)) - Number(allowed.includes(a.id)),
  );
  const shown = new Set(allowedFirst.slice(0, MOST_SHOWN));
  return bots.filter(bot => shown.has(bot));
}

export function LineFaces({ name, bots, mainBot, looking, allowed, onToggle }: LineFacesProps) {
  const more = looking ? 0 : bots.filter(({ id }) => allowed.includes(id)).length - MOST_SHOWN;
  return (
    <div role="group" aria-label={`Who may use ${name}`} className="flex flex-none items-center">
      {facesToShow({ bots, looking, allowed }).map(bot => {
        const isAllowed = allowed.includes(bot.id);
        return (
          <button
            key={bot.id}
            type="button"
            title={isAllowed ? `${bot.name} may use this` : `${bot.name} may not use this`}
            aria-label={`${bot.name} may use ${name}`}
            aria-pressed={isAllowed}
            onClick={() => onToggle(bot.id, !isAllowed)}
            className={cn(
              'about-face grid size-24 place-items-center hover:-translate-y-2 focus-visible:opacity-100',
              !isAllowed && 'grayscale',
              !isAllowed &&
                (looking
                  ? 'opacity-45'
                  : 'opacity-0 group-focus-within/line:opacity-35 group-hover/line:opacity-35'),
            )}
          >
            <BotFace bot={bot} mainBot={mainBot} size={20} />
          </button>
        );
      })}
      {more > 0 && <span className="ps-4 text-label text-count">+{more}</span>}
    </div>
  );
}
