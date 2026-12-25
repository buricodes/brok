import type { LibraryItem } from '@shared/library.ts';
import { BotFace, type PicturedBot } from '@/components/BotFace.tsx';
import { FileBadge } from '@/components/FileBadge.tsx';
import { Icon } from '@/components/Icon.tsx';
import { cn } from '@/lib/cn.ts';
import { delayOf } from './delay.ts';
import { dayInWords, endingOf, lengthInWords, pictureOf } from './look.ts';
import { MovingPreview, usePreview } from './MovingPreview.tsx';

export interface TileActions {
  onOpen: (item: LibraryItem) => void;
  onPin: (item: LibraryItem, on: boolean) => void;
  onBroken: (id: string) => void;
}
interface TileProps extends TileActions {
  item: LibraryItem;
  place: number;
  bot?: PicturedBot;
  mainBot: string;
  isPinned: boolean;
  isBroken: boolean;
}

export function Tile({ item, place, bot, mainBot, isPinned, isBroken, onOpen, onPin, onBroken }: TileProps) {
  const preview = usePreview(item.kind === 'video');
  const picture = isBroken ? '' : pictureOf(item);
  const madeBy = [bot?.name ?? item.from, dayInWords(item.at)].filter(Boolean).join(', ');
  return (
    <article
      data-library-tile={item.id}
      style={delayOf(place)}
      className="group/tile relative min-w-0 animate-lift [contain-intrinsic-size:auto_210px] [content-visibility:auto] motion-reduce:animate-none"
    >
      <button
        type="button"
        aria-label={`Open ${item.title}`}
        onClick={() => onOpen(item)}
        {...preview.listeners}
        className="relative block aspect-4/3 w-full overflow-hidden rounded-row bg-cover-back transition-[scale] duration-160 ease-out after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:outline after:-outline-offset-1 after:outline-picture active:scale-98"
      >
        {picture ? (
          <img
            src={picture}
            alt=""
            loading="lazy"
            decoding="async"
            draggable="false"
            onError={() => onBroken(item.id)}
            className={COVER}
          />
        ) : (
          <span className="absolute inset-0 grid place-items-center">
            {item.page && bot ? (
              <BotFace bot={bot} mainBot={mainBot} size={36} />
            ) : (
              <FileBadge ending={endingOf(item)} />
            )}
          </span>
        )}
        {item.kind === 'video' && (
          <span className="absolute bottom-8 left-8 z-1 rounded-small bg-shade-strong px-7 py-1 text-length text-white tabular-nums">
            {lengthInWords(item.len)}
          </span>
        )}
        <MovingPreview item={item} stage={preview.stage} onPlaying={preview.onPlaying} className={COVER} />
      </button>
      <PinButton item={item} isPinned={isPinned} onPin={onPin} />
      <b title={item.name} className="mt-9 block truncate font-medium">
        {item.title}
      </b>
      <small className="flex items-center gap-6 text-note leading-20 text-axis">
        {bot && <BotFace bot={bot} mainBot={mainBot} size={16} />}
        <span className="min-w-0 truncate">{madeBy}</span>
      </small>
    </article>
  );
}

const COVER = cn(
  'absolute inset-0 size-full object-cover object-top cover-motion motion-safe:group-hover/tile:scale-104',
  'motion-reduce:duration-1',
);

function PinButton({ item, isPinned, onPin }: Pick<TileProps, 'item' | 'isPinned' | 'onPin'>) {
  return (
    <button
      type="button"
      aria-pressed={isPinned}
      aria-label={`Pin ${item.title}`}
      title={isPinned ? 'Unpin' : 'Pin to the top'}
      onClick={() => onPin(item, !isPinned)}
      className={cn(
        'absolute top-6 right-6 grid size-32 place-items-center rounded-half text-white pin-motion active:scale-94',
        isPinned
          ? 'bg-pinned'
          : 'bg-shade group-hover/tile:opacity-100 focus-visible:opacity-100 [@media(hover:hover)]:opacity-0',
      )}
    >
      <Icon
        name="pin"
        className={cn(
          'size-16 transition-[rotate] duration-300 ease-out motion-reduce:duration-1',
          !isPinned && 'rotate-38',
        )}
      />
    </button>
  );
}
