import { PaperShape, type PaperKind } from '@/components/waiting/papers.tsx';
import { RoundShape, ShapeRow, Words } from '@/components/waiting/shapes.tsx';
import { Waiting } from '@/components/waiting/Waiting.tsx';

const TILES: { paper: PaperKind; title: number[] }[] = [
  { paper: 'plan', title: [44, 28] },
  { paper: 'chart', title: [42, 56] },
  { paper: 'text', title: [22, 12, 30] },
  { paper: 'plan', title: [50, 20] },
];
const ROWS_BETWEEN = 2;

export const WaitingPages = () => (
  <Waiting what="your pages">
    <div className="mt-30 grid grid-cols-[repeat(auto-fill,minmax(min(280px,100%),1fr))] gap-x-24 gap-y-30">
      {TILES.map(({ paper, title }, place) => (
        <ShapeRow key={place} row={place * ROWS_BETWEEN}>
          <div className="min-w-0">
            <div className="grid aspect-[1000/620] place-items-center rounded-menu bg-page-cover shadow-page-cover">
              <PaperShape kind={paper} />
            </div>
            <div className="mt-10 flex items-center gap-10">
              <RoundShape size={26} />
              <div className="min-w-0 flex-1">
                <div className="text-option">
                  <Words look="title" sizes={title} />
                </div>
                <div className="text-note">
                  <Words sizes={[32, 20, 24]} />
                </div>
              </div>
            </div>
          </div>
        </ShapeRow>
      ))}
    </div>
  </Waiting>
);
