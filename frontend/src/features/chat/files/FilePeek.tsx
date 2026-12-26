import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { FileKind } from '@shared/chatFiles.ts';
import { cn } from '@/lib/cn.ts';
import { lookAddress, tableQuery } from '@/lib/chatFiles.ts';
import { columnSides } from '@/lib/tables/columnSides.ts';

const MOST_ROWS = 9;
const MOST_COLUMNS = 3;
const SHAPE =
  'pointer-events-none absolute bottom-0 z-10 w-peek overflow-hidden rounded-segment bg-sheet shadow-peek @max-beside-file:hidden motion-safe:animate-file-peek';

interface FilePeekProps {
  place: string;
  kind: FileKind;
  isOwn: boolean;
}

export function FilePeek({ place, kind, isOwn }: FilePeekProps) {
  const className = cn(SHAPE, isOwn ? 'end-beside' : 'start-beside');
  if (kind === 'table') return <TablePeek place={place} className={className} />;
  return kind === 'pdf' && <PagePeek place={place} className={className} />;
}

interface PeekProps {
  place: string;
  className: string;
}

function PagePeek({ place, className }: PeekProps) {
  const [isReady, setReady] = useState(false);
  return (
    <img
      src={lookAddress(place)}
      alt=""
      onLoad={() => setReady(true)}
      className={cn('block', className, !isReady && 'invisible')}
    />
  );
}

function TablePeek({ place, className }: PeekProps) {
  const { data: table } = useQuery(tableQuery(place));
  if (!table?.columns.length) return null;
  const rows = [table.columns, ...table.rows.slice(0, MOST_ROWS - 1)].map(row => row.slice(0, MOST_COLUMNS));
  const sides = columnSides(MOST_COLUMNS, [], rows.slice(1));
  return (
    <span aria-hidden="true" className={cn('flex flex-col text-peek text-ink tabular-nums', className)}>
      {rows.map((row, place) => (
        <span
          key={place}
          className="flex border-0 border-b border-solid border-ink/10 first:bg-ink/5 first:font-semibold"
        >
          {row.map((cell, column) => (
            <span
              key={column}
              className={cn(
                'min-w-0 truncate px-5 py-3',
                column ? 'w-50 flex-none' : 'flex-1',
                sides[column] === 'end' && 'text-end',
              )}
            >
              {cell}
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}
