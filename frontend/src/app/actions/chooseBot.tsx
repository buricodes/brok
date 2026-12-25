import { TeamFace } from '@/components/TeamFace.tsx';
import { menuStore } from '../state/menu.ts';
import { chatBotOf, team } from '../state/team.ts';

const FACE_SIZE = 24;

export const chooseBot = (anchor: Element, onChosen: (botId: string) => void) =>
  menuStore.open(
    anchor,
    <>
      <div className="px-10 py-4 text-label leading-22 text-text-quiet">Give it to</div>
      {team.bots.map(bot => (
        <button key={bot.id} type="button" onClick={() => onChosen(bot.id)}>
          <span className="size-24 flex-none">
            <TeamFace mate={chatBotOf(bot)} mainBot={team.mainBot} size={FACE_SIZE} />
          </span>
          {bot.name}
        </button>
      ))}
    </>,
    'right',
  );
