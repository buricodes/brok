import type { PageNews } from '@shared/pages.ts';
import { PageCover } from '@/components/PageCover.tsx';
import { botIn } from '../../chat.ts';
import { useChatTools } from '../../chatTools.ts';
import type { CardProps } from '../Card.tsx';

function whatHappened({ v, deck, slides, what }: PageNews) {
  if (v !== 1) return what || 'Changed';
  if (!deck) return 'A page for you';
  return `${slides} ${slides === 1 ? 'slide' : 'slides'} for you`;
}

export function PageCard({ row, around }: CardProps) {
  const { openPage } = useChatTools();
  const card = row.b.message?.card;
  if (!card || !('v' in card)) return null;
  const bot = botIn(around, row.b.agentId || around.bot.id);
  return (
    <div className="flex flex-col items-start pt-10 pb-2">
      <button
        key={JSON.stringify(card)}
        type="button"
        onClick={() => openPage(card.id)}
        className="group/page mt-6 mb-8 block w-page-card rounded-panel text-start transition-[scale] duration-180 ease-out active:scale-98.5 motion-safe:animate-tile-up"
      >
        <PageCover page={card} bot={bot} mainBot={around.mainBot} />
        <span className="mt-10 flex items-center gap-10">
          <span className="min-w-0 flex-1">
            <b className="block truncate text-option font-semibold">{card.title}</b>
            <small className="block truncate text-note text-dim">{whatHappened(card)}</small>
          </span>
          <i className="h-32 flex-none rounded-field bg-text px-14 text-small leading-32 font-medium text-page not-italic">
            Open
          </i>
        </span>
      </button>
    </div>
  );
}
