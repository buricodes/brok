import { useState } from 'react';
import type { LibraryItem } from '@shared/library.ts';
import type { PicturedBot } from '@/components/BotFace.tsx';
import { cn } from '@/lib/cn.ts';
import { FolderTile } from './FolderTile.tsx';
import { Tile } from './Tile.tsx';
import { usePin } from './useLibrary.ts';
import type { LibraryView } from './useLibraryView.ts';

interface TilesProps {
  view: LibraryView;
  max: number;
  pins: string[];
  bots: PicturedBot[];
  mainBot: string;
  onOpen: (item: LibraryItem) => void;
  onOpenFolder: (name: string) => void;
  onProblem: (problem: string) => void;
}

export function Tiles({ view, max, pins, bots, mainBot, onOpen, onOpenFolder, onProblem }: TilesProps) {
  const [broken, setBroken] = useState<ReadonlySet<string>>(new Set());
  const pin = usePin(onProblem);
  const { folders, shown } = view;
  const noteBroken = (id: string) => setBroken(before => new Set(before).add(id));
  return (
    <div
      className={cn(
        'mt-20 grid grid-cols-[repeat(auto-fill,minmax(min(200px,46%),1fr))]',
        folders ? 'gap-x-22 gap-y-30' : 'gap-x-18 gap-y-24',
      )}
    >
      {folders?.map((folder, place) => (
        <FolderTile
          key={folder.name}
          folder={folder}
          place={place}
          broken={broken}
          onOpen={onOpenFolder}
          onBroken={noteBroken}
        />
      ))}
      {!folders &&
        shown
          .slice(0, max)
          .map((item, place) => (
            <Tile
              key={item.id}
              item={item}
              place={place}
              bot={bots.find(bot => bot.id === item.bot)}
              mainBot={mainBot}
              isPinned={pins.includes(item.id)}
              isBroken={broken.has(item.id)}
              onOpen={onOpen}
              onPin={(one, on) => pin.mutate({ id: one.id, on })}
              onBroken={noteBroken}
            />
          ))}
    </div>
  );
}
