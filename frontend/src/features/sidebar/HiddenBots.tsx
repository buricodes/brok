import { cn } from '@/lib/cn.ts';
import { RowFace } from './RowFace.tsx';
import type { SidebarBot } from './sidebar.ts';

const MOST_FACES = 4;

interface HiddenBotActions {
  onOpenBot: (botId: string) => void;
  onShowAgain: (botId: string) => void;
}
interface HiddenBotsProps extends HiddenBotActions {
  bots: SidebarBot[];
  mainBot: string;
  isOpen: boolean;
  onToggleHidden: () => void;
}

export function HiddenBots({ bots, mainBot, isOpen, onToggleHidden, ...actions }: HiddenBotsProps) {
  return (
    <>
      <button
        type="button"
        onClick={onToggleHidden}
        aria-expanded={isOpen}
        className="group/faces flex h-44 w-full animate-hidden-bots items-center gap-10 rounded-row px-10 text-start text-detail leading-22 font-medium text-dim transition-colors duration-120 ease-[ease] hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-pink-soft motion-reduce:animate-none"
      >
        <span className="flex">
          {bots.slice(0, MOST_FACES).map(bot => (
            <RowFace
              key={bot.id}
              bot={{ ...bot, state: bot.state === 'need' ? '' : bot.state }}
              mainBot={mainBot}
              size={22}
              className="hidden-face-motion not-first:-ms-10 dimmed-face group-hover/faces:filter-none"
            />
          ))}
        </span>
        {bots.length} hidden
      </button>
      <div className={cn('grid hidden-list-motion', isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
        <div
          inert={!isOpen}
          className={cn(
            'min-h-0 overflow-hidden',
            isOpen ? 'hidden-rows-open-motion opacity-100' : 'invisible hidden-rows-motion opacity-0',
          )}
        >
          {bots.map(({ id, name }) => (
            <HiddenBot key={id} id={id} name={name} {...actions} />
          ))}
        </div>
      </div>
    </>
  );
}

const SMALL_BUTTON =
  'min-h-32 rounded-button px-8 leading-22 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-pink-soft';

function HiddenBot({ id, name, onOpenBot, onShowAgain }: { id: string; name: string } & HiddenBotActions) {
  return (
    <div data-agent={id} className="flex min-h-40 items-center gap-4 pr-2 pl-10 text-option leading-22">
      <button
        type="button"
        title={`Open ${name}`}
        onClick={() => onOpenBot(id)}
        className={cn(SMALL_BUTTON, 'min-w-0 flex-1 truncate ps-0 text-start')}
      >
        {name}
      </button>
      <button
        type="button"
        onClick={() => onShowAgain(id)}
        aria-label={`Show ${name} again`}
        className={cn(SMALL_BUTTON, 'flex-none text-action font-medium text-pink-soft hover:text-link-hover')}
      >
        Show again
      </button>
    </div>
  );
}
