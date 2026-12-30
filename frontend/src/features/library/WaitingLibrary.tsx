import { PaperShape, type PaperKind } from '@/components/waiting/papers.tsx';
import { RoundShape, ShapeRow, Words } from '@/components/waiting/shapes.tsx';
import { Waiting } from '@/components/waiting/Waiting.tsx';

const KINDS = [
  [24, 8],
  [72, 8],
  [42, 8],
  [38, 8],
];
const TILES: { paper: PaperKind; title: number[] }[] = [
  { paper: 'text', title: [34, 30] },
  { paper: 'text', title: [30, 44] },
  { paper: 'table', title: [42] },
  { paper: 'text', title: [22, 12, 28] },
  { paper: 'table', title: [36, 20] },
  { paper: 'text', title: [42, 28] },
  { paper: 'plan', title: [42, 28] },
  { paper: 'chart', title: [42, 54] },
];
const TILES_IN_A_ROW = 4;

export const WaitingKinds = () => (
  <span aria-hidden="true" className="flex items-center">
    {KINDS.map((sizes, place) => (
      <Words key={place} sizes={sizes} className="mx-10" />
    ))}
  </span>
);

const WAYS = [44, 32, 38, 36, 62];

export const WaitingWays = () => (
  <div aria-hidden="true" className="flex min-h-32 flex-wrap items-center gap-2">
    <span className="me-6 text-note leading-20 text-axis">Folders by</span>
    {WAYS.map(width => (
      <Words key={width} sizes={[width]} className="mx-9" />
    ))}
  </div>
);

export const WaitingTiles = () => (
  <Waiting what="your library">
    <div className="mt-20 grid grid-cols-[repeat(auto-fill,minmax(min(200px,46%),1fr))] gap-x-18 gap-y-24">
      {TILES.map(({ paper, title }, place) => (
        <ShapeRow key={place} row={Math.floor(place / TILES_IN_A_ROW) * TILES_IN_A_ROW}>
          <div className="min-w-0">
            <div className="grid aspect-4/3 place-items-center rounded-row bg-cover-back">
              <PaperShape kind={paper} />
            </div>
            <div className="mt-9">
              <Words look="title" sizes={title} />
            </div>
            <div className="flex items-center gap-6 text-note leading-20">
              <RoundShape size={16} />
              <span>
                <Words sizes={[30, 34]} />
              </span>
            </div>
          </div>
        </ShapeRow>
      ))}
    </div>
  </Waiting>
);
