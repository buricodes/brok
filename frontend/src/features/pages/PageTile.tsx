import type { Page } from '@shared/pages.ts';
import type { BotLook } from '@shared/usage.ts';
import { Face } from '@/components/Face.tsx';
import { PageCover } from '@/components/PageCover.tsx';
import { botOf } from './botOf.ts';
import { ago } from './pageWords.ts';

const STAGGER_MS = 45;
const LAST_STAGGERED = 8;

interface PageTileProps {
  page: Page;
  place: number;
  bots: BotLook[];
  mainBot: string;
  onOpen: () => void;
}

export function PageTile({ page, place, bots, mainBot, onOpen }: PageTileProps) {
  const bot = botOf(bots, page.agentId);
  return (
    <button
      type="button"
      data-page-tile={page.id}
      onClick={onOpen}
      style={{ animationDelay: `${Math.min(place, LAST_STAGGERED) * STAGGER_MS}ms` }}
      className="group/page min-w-0 rounded-panel text-start transition-[scale] duration-180 ease-out active:scale-98.5 motion-safe:animate-tile-up"
    >
      <PageCover page={page} bot={bot} mainBot={mainBot} />
      <span className="mt-10 flex items-center gap-10">
        <Face bot={bot} mainBot={mainBot} size={26} />
        <span className="min-w-0 flex-1">
          <b className="block truncate text-option font-semibold">{page.title}</b>
          <small className="block truncate text-note text-dim">{`${bot.name}, ${ago(page.at)}`}</small>
        </span>
      </span>
    </button>
  );
}
