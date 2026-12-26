import type { ReactNode } from 'react';
import { TeamFace } from '@/components/TeamFace.tsx';
import { Icon } from '@/components/Icon.tsx';
import { cn } from '@/lib/cn.ts';
import { FoldingRows } from '../FoldingRows.tsx';
import type { BotState } from '../sidebar.ts';
import type { GroupOfBots } from './sections.ts';

const MOST_FACES = 4;
const FACE_SIZE = 18;
const URGENCY: { state: BotState; look: string; words: string }[] = [
  { state: 'need', look: 'bg-amber', words: 'needs you' },
  { state: 'new', look: 'bg-blue', words: 'has something new' },
  { state: 'work', look: 'bg-pink-mid', words: 'is working' },
];

interface BotGroupProps {
  group: GroupOfBots;
  mainBot: string;
  onFold: () => void;
  children: ReactNode;
}

export function BotGroup({ group, mainBot, onFold, children }: BotGroupProps) {
  const { id, name, isClosed } = group;
  return (
    <>
      <button
        type="button"
        data-group={id}
        aria-expanded={!isClosed}
        onClick={onFold}
        className="group/faces flex h-32 w-full items-center gap-6 rounded-field ps-6 pe-10 text-start text-label font-medium text-dim transition-colors duration-120 hover:bg-fill-faint hover:text-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-pink-soft"
      >
        <Icon
          name="chevron"
          className={cn('group-chevron-motion size-14 flex-none', isClosed && '-rotate-90')}
        />
        <span className="min-w-0 truncate">{name}</span>
        {isClosed && <WhoIsInside group={group} mainBot={mainBot} />}
      </button>
      <FoldingRows isOpen={!isClosed}>{children}</FoldingRows>
    </>
  );
}

function WhoIsInside({ group: { bots }, mainBot }: { group: GroupOfBots; mainBot: string }) {
  const urgent = URGENCY.find(({ state }) => bots.some(bot => bot.state === state));
  return (
    <span className="ms-auto flex flex-none animate-appear items-center">
      {urgent && (
        <i
          role="img"
          aria-label={`A Bot ${urgent.words}`}
          className={cn('me-10 size-8 rounded-half', urgent.look)}
        />
      )}
      {bots.slice(0, MOST_FACES).map(bot => (
        <span key={bot.id} className="relative -ms-6 size-18">
          <TeamFace mate={bot} mainBot={mainBot} size={FACE_SIZE} isStill />
        </span>
      ))}
    </span>
  );
}
