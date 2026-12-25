import type { Page } from '@shared/pages.ts';
import type { BotLook } from '@shared/usage.ts';
import { cn } from '@/lib/cn.ts';
import { Face } from './Face.tsx';
import { Slide } from './Slide.tsx';

interface PageCoverProps {
  page: Pick<Page, 'id' | 'first' | 'deck' | 'look'>;
  bot: BotLook;
  mainBot: string;
}

export function PageCover({ page, bot, mainBot }: PageCoverProps) {
  const { id, first, deck, look } = page;
  const isDeck = first && deck;
  return (
    <span
      className={cn(
        'grid place-items-center overflow-hidden rounded-menu shadow-page-cover transition-shadow duration-180 ease-[ease] group-hover/page:shadow-page-cover-hover',
        isDeck ? 'aspect-[16/9]' : 'aspect-[1000/620] bg-page-cover',
      )}
    >
      {isDeck && <Slide slide={first} place={0} look={deck} deckId={id} />}
      {!isDeck && look > 0 && (
        <img
          src={`/brok/app/page-look?id=${encodeURIComponent(id)}&v=${look}`}
          alt=""
          loading="lazy"
          className="block size-full object-cover object-top transition-[scale] duration-420 ease-out group-hover/page:scale-102.5"
        />
      )}
      {!isDeck && !look && <Face bot={bot} mainBot={mainBot} size={40} />}
    </span>
  );
}
