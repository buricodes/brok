import { Face } from '@/components/Face.tsx';
import { cn } from '@/lib/cn.ts';
import { safeAddress } from '@/lib/safeAddress.ts';
import { hop } from '@/lib/hop.ts';
import type { TeamMember } from '@/lib/team.ts';

const MANY = 6;
const FACE = 32;

interface BotFacesProps {
  team: TeamMember[];
  mainBot: string;
  chosen: string[];
  appName: string;
  isWide: boolean | undefined;
  onToggle: (botId: string) => void;
  onWiden: () => void;
}

export function BotFaces(props: BotFacesProps) {
  const { team, mainBot, chosen, appName, isWide, onToggle, onWiden } = props;
  const isCrowded = team.length > MANY;
  const showsAll = !isCrowded || isWide !== false;
  return (
    <div
      role="group"
      aria-label={`Who may use ${appName}`}
      className={cn(
        'flex flex-none',
        isWide && 'max-w-[min(100%,460px)] flex-wrap justify-end max-[901px]:justify-start',
      )}
    >
      {(showsAll ? team : chosenFirst(team, chosen)).map((bot, index) => (
        <FaceButton
          key={bot.id}
          bot={bot}
          mainBot={mainBot}
          index={index}
          isChosen={chosen.includes(bot.id)}
          label={`${bot.name} may use ${appName}`}
          onToggle={() => onToggle(bot.id)}
        />
      ))}
      {isCrowded && (
        <button
          type="button"
          aria-expanded={Boolean(isWide)}
          onClick={onWiden}
          className="relative grid h-44 min-w-42 animate-face-in place-items-center rounded-row px-8 text-action leading-20 text-dim"
        >
          {isWide ? 'Fewer' : `+${team.length - MANY + 1}`}
        </button>
      )}
    </div>
  );
}

const chosenFirst = (team: TeamMember[], chosen: string[]) =>
  [...team]
    .sort((a, b) => Number(chosen.includes(b.id)) - Number(chosen.includes(a.id)))
    .slice(0, MANY - 1)
    .sort((a, b) => team.indexOf(a) - team.indexOf(b));

interface FaceButtonProps {
  bot: TeamMember;
  mainBot: string;
  index: number;
  isChosen: boolean;
  label: string;
  onToggle: () => void;
}

function FaceButton({ bot, mainBot, index, isChosen, label, onToggle }: FaceButtonProps) {
  const picture = safeAddress(bot.avatarUrl);
  return (
    <button
      type="button"
      aria-pressed={isChosen}
      aria-label={label}
      data-name={bot.name}
      onClick={event => {
        onToggle();
        hop(event.currentTarget.firstElementChild);
      }}
      style={{ animationDelay: `${index * 45}ms` }}
      className={cn(
        'group/face relative grid h-44 w-42 animate-face-in place-items-center rounded-row',
        'after:pointer-events-none after:absolute after:start-1/2 after:bottom-full after:z-3 after:max-w-180',
        'after:-translate-x-1/2 after:translate-y-3 after:truncate after:rounded-mem after:bg-text after:px-8 after:py-4',
        'after:text-label after:font-strong after:text-page after:opacity-0 after:content-[attr(data-name)]',
        'after:transition-[opacity,translate] after:duration-125 after:ease-[ease]',
        'hover:after:translate-y-0 hover:after:opacity-100',
        'focus-visible:after:translate-y-0 focus-visible:after:opacity-100',
      )}
    >
      <span
        className={cn(
          'access-motion size-32 flex-none',
          isChosen
            ? 'group-active/face:scale-90'
            : 'scale-84 [filter:grayscale(1)_brightness(0.52)] group-active/face:scale-90 group-hover/face:scale-92 group-hover/face:[filter:grayscale(0.2)_brightness(0.7)]',
        )}
      >
        {picture ? (
          <img src={picture} alt="" className="size-full rounded-row object-cover" />
        ) : (
          <span className="block scale-114">
            <Face bot={bot} mainBot={mainBot} size={FACE} />
          </span>
        )}
      </span>
    </button>
  );
}
