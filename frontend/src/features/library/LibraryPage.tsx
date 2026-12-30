import { useRef } from 'react';
import type { Library, LibraryItem } from '@shared/library.ts';
import type { PicturedBot } from '@/components/BotFace.tsx';
import { KindFilter, OpenFolder, PinkButton, WayFilter } from './Filters.tsx';
import { EmptyLibrary, NothingFound } from './NothingHere.tsx';
import { SearchField } from './SearchField.tsx';
import { Tiles } from './Tiles.tsx';
import { useFolderScroll } from './useFolderScroll.ts';
import { useGrowingList } from './useGrowingList.ts';
import { useLibrary } from './useLibrary.ts';
import { WaitingKinds, WaitingTiles, WaitingWays } from './WaitingLibrary.tsx';
import { useLibraryView } from './useLibraryView.ts';

interface LibraryPageProps {
  bots: PicturedBot[];
  mainBot: string;
  onOpen: (item: LibraryItem) => void;
  onProblem: (problem: string) => void;
}

const NOTHING: Library = { items: [], pins: [] };

export function LibraryPage({ bots, mainBot, onOpen, onProblem }: LibraryPageProps) {
  const { data, error } = useLibrary();
  const library = data ?? NOTHING;
  const view = useLibraryView(library, bots);
  const { page, openFolder, openSetAside, leaveFolder } = useFolderScroll(view);
  const list = [view.kind, view.folder, view.isSetAside, view.words].join('|');
  const { max, end } = useGrowingList(view.folders ? 0 : view.shown.length, list);
  const search = useRef<HTMLInputElement>(null);
  const isEmpty = !library.items.length;
  const isWaiting = !data && !error;
  const isInside = !!view.folder || view.isSetAside;

  function showEverything() {
    view.showEverything();
    search.current?.focus();
  }

  return (
    <div
      ref={page}
      className="mx-auto max-w-library px-24 pb-48 text-option [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-3 [&_button:focus-visible]:outline-pink-soft"
    >
      <h1 className="m-0 mb-4 text-page-title font-semibold">Library</h1>
      <p className="m-0 text-control text-text-quiet">Everything your Bots made for you.</p>
      <SearchField field={search} value={view.typed} onChange={view.setTyped} />
      <div role="group" aria-label="Kind" className="-ms-10 mt-12 flex min-h-34 flex-wrap gap-2">
        {isWaiting && <WaitingKinds />}
        {!isEmpty && <KindFilter chosen={view.kind} countKind={view.countKind} onChoose={view.setKind} />}
      </div>
      <div data-part="heading" className="mt-14">
        {isWaiting && <WaitingWays />}
        {isInside && (
          <OpenFolder
            name={view.isSetAside ? 'Set aside' : view.folder}
            count={view.shown.length}
            isSetAside={view.isSetAside}
            onLeave={leaveFolder}
          />
        )}
        {!isInside && !isEmpty && !view.words && view.ways.length > 1 && (
          <WayFilter ways={view.ways} chosen={view.way} onChoose={view.chooseWay} />
        )}
      </div>
      {error && !data && (
        <p role="alert" className="m-0 mt-20 py-26 wrap-anywhere">
          {error.message}
        </p>
      )}
      {isWaiting && <WaitingTiles />}
      {data && (
        <Tiles
          view={view}
          max={max}
          pins={library.pins}
          bots={bots}
          mainBot={mainBot}
          onOpen={onOpen}
          onOpenFolder={openFolder}
          onProblem={onProblem}
        />
      )}
      <div role="status">
        {data && isEmpty && <EmptyLibrary bot={bots.find(bot => bot.id === mainBot)} />}
        {!isEmpty && !view.shown.length && <NothingFound view={view} onShowEverything={showEverything} />}
      </div>
      {view.setAsideCount > 0 && <SetAsideNote count={view.setAsideCount} onShow={openSetAside} />}
      <div ref={end} aria-hidden="true" className="h-1" />
    </div>
  );
}

function SetAsideNote({ count, onShow }: { count: number; onShow: () => void }) {
  const isOne = count === 1;
  return (
    <p className="m-0 mt-28 text-note leading-20 text-axis">
      {`${count.toLocaleString('en-GB')} more ${isOne ? 'was' : 'were'} set aside by your Bots. `}
      <PinkButton onClick={onShow}>{isOne ? 'Show it' : 'Show them'}</PinkButton>
    </p>
  );
}
