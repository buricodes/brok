import { Fragment } from 'react';
import type { SheetPart } from '@shared/askCards.ts';
import { cn } from '@/lib/cn.ts';
import { isNumber } from './changeWords.ts';

type Row = SheetPart['rows'][number];
type Cell = Row['cells'][number];

const LABEL = 'text-cell-label font-medium text-count';
const LONGEST_SHOWN = 26;
const LAST_STAGGERED = 20;
const STAGGER_MS = 35;
const CELLS_A_ROW = 4;

interface ChangedCellsProps {
  part: SheetPart;
  isNamed: boolean;
  isDone: boolean;
}

export function ChangedCells({ part: { tab, cols, rows }, isNamed, isDone }: ChangedCellsProps) {
  const areNumbers = cols.map((_, column) =>
    rows.some(({ head, cells }) => !head && isNumber(cells[column]?.v ?? '')),
  );
  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={tab}
      className="mt-14 w-max max-w-full animate-ask-picture overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-line"
    >
      {isNamed && <b className="mb-4 block text-tail-left font-medium text-dim">{tab}</b>}
      <table className="m-1 min-w-[min(440px,100cqi)] border-collapse text-cells tabular-nums">
        <thead>
          <tr>
            <th className={cn(LABEL, 'px-8 py-3')} />
            {cols.map(column => (
              <th key={column} scope="col" className={cn(LABEL, 'px-8 py-3 text-center')}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, place) => (
            <Fragment key={row.n}>
              {isAfterGap(rows, place) && (
                <tr aria-hidden="true">
                  <td
                    colSpan={cols.length + 1}
                    className="h-10 border-x-0 border-y border-solid border-connector p-0"
                  />
                </tr>
              )}
              <CellRow row={row} place={place} areNumbers={areNumbers} isDone={isDone} />
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function isAfterGap(rows: Row[], place: number) {
  const before = rows[place - 1]?.n ?? 0;
  return before > 0 && (rows[place]?.n ?? 0) > before + 1;
}

interface CellRowProps {
  row: Row;
  place: number;
  areNumbers: boolean[];
  isDone: boolean;
}

function cellLook({ chg: isChanged }: Cell, isHead: boolean, isDone: boolean) {
  if (isDone && (isChanged || !isHead)) return 'font-normal text-caption';
  if (isChanged) return 'font-semibold text-brightest';
  return isHead ? 'font-semibold text-dim' : 'text-count';
}

const CellRow = ({ row, place, areNumbers, isDone }: CellRowProps) => (
  <tr>
    <th scope="row" className={cn(LABEL, 'w-26 py-3 ps-0 pe-8 text-end')}>
      {row.n}
    </th>
    {row.cells.map((cell, column) => (
      <td
        key={column}
        title={cell.v.length > LONGEST_SHOWN ? cell.v : undefined}
        className={cn(
          'max-w-240 truncate border border-solid border-connector px-10 py-7',
          areNumbers[column] && 'text-end',
          cellLook(cell, row.head, isDone),
        )}
      >
        {cell.chg ? <ChangedCell cell={cell} order={place * CELLS_A_ROW + column} isDone={isDone} /> : cell.v}
      </td>
    ))}
  </tr>
);

const ChangedCell = ({ cell, order, isDone }: { cell: Cell; order: number; isDone: boolean }) => (
  <span
    style={{ animationDelay: `${Math.min(order, LAST_STAGGERED) * STAGGER_MS}ms` }}
    className={cn(
      'inline-block animate-cell-changed underline decoration-[1.5px] underline-offset-5',
      isDone ? 'decoration-transparent' : 'decoration-pink',
    )}
  >
    {cell.was && !isDone && (
      <s className="me-8 inline-block font-normal text-count line-through decoration-count decoration-1">
        <span className="unseen">was </span>
        {cell.was}
      </s>
    )}
    {cell.v || (!isDone && <em className="font-normal text-dim not-italic">empty</em>)}
  </span>
);
