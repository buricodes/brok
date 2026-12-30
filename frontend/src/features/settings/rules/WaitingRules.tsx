import { RoundShape, ShapeRow, Words } from '@/components/waiting/shapes.tsx';
import { Waiting } from '@/components/waiting/Waiting.tsx';

const TITLES = [
  [40, 28, 52, 36],
  [30, 60, 24],
  [48, 22, 44, 30, 26],
];

export const WaitingRules = ({ rows }: { rows: number }) => (
  <Waiting what="your rules">
    <div className="mt-14">
      {Array.from({ length: rows }, (_, row) => (
        <ShapeRow key={row} row={row}>
          <div className="flex min-h-62 items-center gap-14 border-b border-rule py-8">
            <span className="flex-none roomy:w-88">
              <RoundShape size={28} className="mx-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div>
                <Words look="title" sizes={TITLES[row % TITLES.length] ?? []} />
              </div>
              <div className="text-note">
                <Words sizes={[28, 36, 30, 44]} />
              </div>
            </div>
            <Words sizes={[8, 38, 30]} className="me-46" />
          </div>
        </ShapeRow>
      ))}
      {!rows && <Words sizes={[24, 34, 28, 40, 52]} />}
    </div>
  </Waiting>
);
