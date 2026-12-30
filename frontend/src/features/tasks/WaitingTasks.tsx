import { ButtonShape, RoundShape, ShapeRow, Words } from '@/components/waiting/shapes.tsx';
import { Waiting } from '@/components/waiting/Waiting.tsx';
import { cn } from '@/lib/cn.ts';
import { ROW, ROW_MIDDLE } from './rows/TaskRow.tsx';

const TITLES = [
  [56, 22, 34, 54],
  [32, 22, 28, 28, 24],
  [28, 8, 36, 14, 28],
  [28, 22, 42, 38],
];
const FACE = 29;

export function WaitingTasks({ onTryAgain }: { onTryAgain: () => void }) {
  return (
    <Waiting what="your tasks" onTryAgain={onTryAgain}>
      <div className="mt-36 text-control">
        <Words look="title" sizes={[46, 30, 28]} />
      </div>
      {TITLES.map((title, row) => (
        <ShapeRow key={row} row={row + 1}>
          <div className={cn(ROW, ROW_MIDDLE)}>
            <RoundShape size={FACE} className="mx-5" />
            <div className="min-w-0 flex-1">
              <div>
                <Words look="title" sizes={title} />
              </div>
              <div className="text-detail">
                <Words sizes={[20, 40, 20]} />
              </div>
            </div>
            <ButtonShape width={85} />
          </div>
        </ShapeRow>
      ))}
    </Waiting>
  );
}
