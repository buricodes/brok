import { RoundShape, ShapeRow, Words } from '@/components/waiting/shapes.tsx';
import { Waiting } from '@/components/waiting/Waiting.tsx';

const ROWS = [
  { name: [38, 28, 12, 22], starts: [30, 14, 28, 40, 28], state: [18, 14, 30] },
  { name: [52, 34], starts: [30, 42, 20, 26], state: [14, 39] },
  { name: [30, 46, 40], starts: [28, 14, 32], state: [22, 14, 44] },
];

export const WaitingRoutines = () => (
  <Waiting what="your routines">
    {ROWS.map(({ name, starts, state }, row) => (
      <ShapeRow key={row} row={row * 2}>
        <div className="flex min-h-72 items-center gap-14 border-b border-rule py-10">
          <RoundShape size={28} className="mx-5" />
          <div className="min-w-0 flex-1">
            <div>
              <Words look="title" sizes={name} />
            </div>
            <div className="text-note">
              <Words sizes={starts} />
            </div>
          </div>
          <Words sizes={state} className="shrink-0" />
        </div>
      </ShapeRow>
    ))}
  </Waiting>
);
