import type { BotLook } from '@shared/usage.ts';
import { BotChoice } from '@/components/BotChoice.tsx';
import { hop } from '@/lib/hop.ts';

export interface TeamBot extends BotLook {
  picture?: string;
}
export interface Team {
  team: TeamBot[];
  mainBot: string;
}

interface BotAccessProps extends Team {
  label: string;
  thing: string;
  allowed: string[];
  onChange: (allowed: string[]) => void;
}

export function BotAccess({ label, thing, allowed, onChange, team, mainBot }: BotAccessProps) {
  function toggle(id: string, button: HTMLElement) {
    hop(button.firstElementChild);
    onChange(allowed.includes(id) ? allowed.filter(other => other !== id) : [...allowed, id]);
  }
  return (
    <div
      role="group"
      aria-label={label}
      className="col-[2/-1] -ms-6 flex flex-none flex-wrap justify-start broad:col-auto broad:ms-0 broad:max-w-270 broad:justify-end"
    >
      {team.map((bot, place) => (
        <BotChoice
          key={bot.id}
          bot={{ ...bot, avatarUrl: bot.picture }}
          mainBot={mainBot}
          label={`${bot.name} may use ${thing}`}
          place={place}
          isAllowed={allowed.includes(bot.id)}
          onClick={event => toggle(bot.id, event.currentTarget)}
        />
      ))}
    </div>
  );
}
