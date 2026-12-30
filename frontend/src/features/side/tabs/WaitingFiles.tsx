import { ShapeRow, SquareShape, Words } from '@/components/waiting/shapes.tsx';
import { Waiting } from '@/components/waiting/Waiting.tsx';

const NAMES = [[62, 40], [48, 28, 36], [84], [40, 56], [70, 30]];

export const WaitingFiles = () => (
  <Waiting what="the files">
    <div className="flex flex-col gap-2">
      {NAMES.map((name, row) => (
        <ShapeRow key={row} row={row}>
          <div className="flex items-center gap-12 px-8 py-7">
            <SquareShape size={40} />
            <div className="min-w-0">
              <div className="text-detail leading-22">
                <Words look="title" sizes={name} />
              </div>
              <div className="text-label leading-22">
                <Words sizes={[40, 32]} />
              </div>
            </div>
          </div>
        </ShapeRow>
      ))}
    </div>
  </Waiting>
);
