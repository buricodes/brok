import { memo, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { Table } from '@shared/chatFiles.ts';
import { Icon } from '@/components/Icon.tsx';
import { TextButton } from '@/components/TextButton.tsx';
import { countInWords, saveFiles, tableQuery } from '@/lib/chatFiles.ts';
import { counted } from '@/lib/counted.ts';
import { wordsOf } from '@/lib/saving.ts';
import { cn } from '@/lib/cn.ts';
import { columnSides, type ColumnSide } from '@/lib/tables/columnSides.ts';
import { useSaving } from '@/lib/useSaving.ts';
import { nextOrder, sorted, type Order } from './sorting.ts';
import { useShownPart } from './viewerState.ts';
import { OpenElsewhere, ViewerFrame, ViewerNote, type ViewerProps } from './ViewerFrame.tsx';

const LONGEST_WHOLE = 40;

export function TableViewer({ place, facts, ...actions }: ViewerProps) {
  const saving = useSaving();
  const { data: table, error } = useQuery(tableQuery(place));
  const columns = table && counted(table.columns.length, 'column');
  const isCut = table && table.total !== table.rows.length;
  return (
    <ViewerFrame
      facts={facts}
      about={[countInWords(facts), columns].filter(Boolean).join(', ')}
      saving={saving}
      onSave={() => saving.save(() => saveFiles([place]))}
      {...actions}
    >
      {error && <ViewerNote>{wordsOf(error)}</ViewerNote>}
      {table && !table.columns.length && <ViewerNote>This table is empty.</ViewerNote>}
      {isCut && (
        <ViewerNote>
          {`These are the first ${counted(table.rows.length, 'row')}. `}
          <OpenElsewhere path={facts.path}>Open the whole table</OpenElsewhere>
        </ViewerNote>
      )}
      {!!table?.columns.length && <SortedTable table={table} />}
    </ViewerFrame>
  );
}

function SortedTable({ table: { columns, rows } }: { table: Table }) {
  const [order, setOrder] = useState<Order | null>(null);
  const sides = useMemo(() => columnSides(columns.length, [], rows), [columns, rows]);
  const inOrder = useMemo(() => sorted(rows, order), [rows, order]);
  const { shown, left, showMore } = useShownPart(inOrder);
  return (
    <>
      <table className="w-full border-collapse text-small tabular-nums">
        <thead>
          <tr>
            {columns.map((name, column) => (
              <ColumnHead
                key={column}
                name={name}
                side={sides[column]}
                order={order?.column === column ? order : null}
                onSort={() => setOrder(nextOrder(order, column))}
              />
            ))}
          </tr>
        </thead>
        <tbody>
          {shown.map((cells, place) => (
            <TableRow key={place} cells={cells} sides={sides} />
          ))}
        </tbody>
      </table>
      {left > 0 && <TextButton onClick={showMore}>{`Show more, ${counted(left, 'row')} left`}</TextButton>}
    </>
  );
}

interface ColumnHeadProps {
  name: string;
  side?: ColumnSide;
  order: Order | null;
  onSort: () => void;
}

function directionOf(order: Order | null) {
  if (!order) return 'none';
  return order.isUp ? 'ascending' : 'descending';
}

const ColumnHead = ({ name, side, order, onSort }: ColumnHeadProps) => (
  <th
    aria-sort={directionOf(order)}
    className="sticky -top-4 z-1 border-0 border-b border-solid border-fill-strong bg-side p-0"
  >
    <button
      type="button"
      onClick={onSort}
      className={cn(
        'flex min-h-36 w-full items-center gap-6 px-8 text-label font-medium whitespace-nowrap text-muted hover:text-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue',
        side === 'end' && 'justify-end',
      )}
    >
      {name || 'No name'}
      {order && (
        <Icon
          name="chevron"
          className={cn('group-chevron-motion size-12 flex-none', order.isUp && 'rotate-180')}
        />
      )}
    </button>
  </th>
);

interface TableRowProps {
  cells: string[];
  sides: ColumnSide[];
}

const TableRow = memo(function TableRow({ cells, sides }: TableRowProps) {
  return (
    <tr>
      {cells.map((cell, column) => (
        <td
          key={column}
          className={cn(
            'border-0 border-b border-solid border-rule px-8 py-9 align-top',
            column === 0 || cell.length > LONGEST_WHOLE
              ? 'min-w-140 wrap-anywhere whitespace-pre-line'
              : 'whitespace-nowrap',
            sides[column] === 'end' && 'text-end',
          )}
        >
          {cell}
        </td>
      ))}
    </tr>
  );
});
