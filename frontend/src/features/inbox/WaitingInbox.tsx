import { RoundShape, ShapeRow, Words } from '@/components/waiting/shapes.tsx';
import { Waiting } from '@/components/waiting/Waiting.tsx';

const ROWS = [
  { bot: 29, title: [36, 28, 18], ago: 22 },
  { bot: 27, title: [24, 36, 16, 28, 32], ago: 14 },
  { bot: 34, title: [36, 14, 34, 14, 26], ago: 16 },
  { bot: 29, title: [28, 56], ago: 22 },
  { bot: 27, title: [10, 20, 42, 28, 60], ago: 14 },
  { bot: 34, title: [20, 38, 14, 30], ago: 16 },
];
const MESSAGE = [24, 10, 26, 8, 34, 22, 28, 8, 36, 22];
const CHIPS = [0, 1, 2];

export const WaitingBotChips = () => (
  <span aria-hidden="true" className="flex gap-4">
    {CHIPS.map(place => (
      <span key={place} className="grid size-32 place-items-center">
        <RoundShape size={26} />
      </span>
    ))}
  </span>
);

export const WaitingInbox = () => (
  <Waiting what="your inbox">
    <div className="px-10 pt-14 pb-6 text-tick">
      <Words sizes={[38]} />
    </div>
    {ROWS.map(({ bot, title, ago }, row) => (
      <ShapeRow key={row} row={row}>
        <div className="flex gap-10 py-10 ps-22 pe-10">
          <RoundShape size={28} className="mt-1" />
          <div className="min-w-0 flex-1">
            <div className="flex justify-between text-label leading-20">
              <Words sizes={[bot]} />
              <Words sizes={[ago]} />
            </div>
            <div className="text-detail">
              <Words look="title" sizes={title} />
            </div>
            <div className="text-label leading-17">
              <Words sizes={MESSAGE} />
            </div>
          </div>
        </div>
      </ShapeRow>
    ))}
  </Waiting>
);
