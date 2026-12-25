import { FileBadge } from '@/components/FileBadge.tsx';
import { cn } from '@/lib/cn.ts';
import { delayOf } from './delay.ts';
import { countOf, endingOf, pictureOf } from './look.ts';
import type { Folder } from './sorting.ts';

interface FolderTileProps {
  folder: Folder;
  place: number;
  broken: ReadonlySet<string>;
  onOpen: (name: string) => void;
  onBroken: (id: string) => void;
}

const MOST_PICTURES = 3;
const LAYERS = [
  'top-14 z-3 group-hover/folder:translate-y-3',
  'inset-[7px_5%_14px] z-2 group-hover/folder:-translate-y-5 group-hover/folder:-rotate-[1.5deg]',
  'inset-[0_10%_21px] z-1 group-hover/folder:-translate-y-10 group-hover/folder:rotate-2',
];

export function FolderTile({ folder, place, broken, onOpen, onBroken }: FolderTileProps) {
  const [first] = folder.items;
  const pictured = folder.items
    .filter(item => !broken.has(item.id) && pictureOf(item))
    .slice(0, MOST_PICTURES);
  return (
    <button
      type="button"
      data-folder={folder.name}
      style={delayOf(place)}
      onClick={() => onOpen(folder.name)}
      className="group/folder block min-w-0 animate-lift text-start motion-reduce:animate-none"
    >
      <span className="relative block aspect-4/3 transition-[scale] duration-160 ease-out group-active/folder:scale-98">
        {pictured.map((item, layer) => (
          <span
            key={item.id}
            className={cn(
              'stack-motion absolute inset-0 origin-bottom overflow-hidden rounded-row bg-cover-back shadow-badge',
              'after:absolute after:inset-0 after:rounded-[inherit] after:outline after:-outline-offset-1 after:outline-picture',
              'motion-reduce:transform-none! motion-reduce:transition-none',
              LAYERS[layer],
            )}
          >
            <img
              src={pictureOf(item)}
              alt=""
              loading="lazy"
              decoding="async"
              draggable="false"
              onError={() => onBroken(item.id)}
              className={cn('size-full object-cover object-top', layer > 0 && 'opacity-60')}
            />
          </span>
        ))}
        {!pictured.length && first && (
          <span className="absolute inset-0 grid place-items-center overflow-hidden rounded-row bg-cover-back shadow-badge">
            <FileBadge ending={endingOf(first)} />
          </span>
        )}
      </span>
      <b className="mt-12 block truncate text-control font-semibold">{folder.name}</b>
      <small className="text-note leading-20 text-axis tabular-nums">{countOf(folder.items.length)}</small>
    </button>
  );
}
