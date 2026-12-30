import type { ReactNode } from 'react';
import { cn } from '@/lib/cn.ts';

const LINES = [42, 38, 42, 34, 22];
const CELLS = [20, 16, 18];
const COLUMNS = [18, 30, 24, 42, 34, 48];
const STEPS = [62, 48, 70, 38];
const ROWS = [0, 1, 2, 3];

const BAR = 'block breathes rounded-pill bg-fill';

const Paper = ({ className, children }: { className: string; children: ReactNode }) => (
  <i className={cn('block flex-none animate-waiting-shown bg-shape-soft', className)}>{children}</i>
);

const TextPaper = () => (
  <Paper className="h-82 w-62 rounded-mem px-10 pt-11">
    <i className={cn(BAR, 'h-6 w-26')} />
    <i className="mt-8 grid gap-6">
      {LINES.map((width, place) => (
        <i key={place} style={{ width }} className={cn(BAR, 'h-4')} />
      ))}
    </i>
  </Paper>
);

const TablePaper = () => (
  <Paper className="grid h-68 w-88 content-center gap-9 rounded-mem px-8">
    {ROWS.map(row => (
      <i key={row} className="grid grid-cols-3 gap-5">
        {CELLS.map((_, column) => (
          <i
            key={column}
            style={{ width: CELLS[(row + column) % CELLS.length] }}
            className={cn(BAR, row ? 'h-4' : 'h-6')}
          />
        ))}
      </i>
    ))}
  </Paper>
);

const ChartPaper = () => (
  <Paper className="relative h-84 w-116 rounded-segment px-12 pt-11">
    <i className={cn(BAR, 'h-6 w-34')} />
    <i className="absolute bottom-10 flex items-end gap-5">
      {COLUMNS.map((height, place) => (
        <i key={place} style={{ height }} className="block w-11 breathes rounded-mark bg-fill" />
      ))}
    </i>
  </Paper>
);

const PlanPaper = () => (
  <Paper className="h-84 w-116 rounded-segment px-12 pt-11">
    <i className={cn(BAR, 'h-6 w-42')} />
    <i className="mt-9 grid gap-6">
      {STEPS.map((width, place) => (
        <i key={place} className="flex items-center gap-5">
          <i className="block size-7 breathes rounded-line bg-fill" />
          <i style={{ width }} className={cn(BAR, 'h-5')} />
        </i>
      ))}
    </i>
  </Paper>
);

const PAPERS = { text: TextPaper, table: TablePaper, chart: ChartPaper, plan: PlanPaper };
export type PaperKind = keyof typeof PAPERS;

export function PaperShape({ kind }: { kind: PaperKind }) {
  const Drawing = PAPERS[kind];
  return <Drawing />;
}
