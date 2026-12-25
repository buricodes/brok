import type { Cell } from '@/lib/formattedText/types.ts';
import { plainWords } from '@/lib/formattedText/plainWords.ts';
import { columnSides } from '@/lib/tables/columnSides.ts';
import { CopyTableButton } from './CopyTableButton.tsx';
import { InlineText } from './InlineText.tsx';

interface DataTableProps {
  head: Cell[];
  align: string[];
  rows: Cell[][];
}

const textsOf = (cells: Cell[]) => cells.map(({ text }) => text);

export function DataTable({ head, align, rows }: DataTableProps) {
  const sides = columnSides(head.length, align, rows.map(textsOf));
  const readTable = () => ({
    rows: [head, ...rows].map(cells => head.map((_, column) => plainWords(cells[column]?.content ?? []))),
    isNumber: sides.map(side => side === 'end'),
  });
  return (
    <div data-table="" className="mt-6 mb-12 max-w-full min-w-0">
      <div
        tabIndex={0}
        role="region"
        aria-label="Table"
        className="overflow-x-auto overscroll-x-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-pink-soft"
      >
        <table>
          <thead>
            <tr>
              {head.map(({ content }, column) => (
                <th key={column} scope="col" data-align={sides[column]}>
                  <InlineText content={content} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((cells, row) => (
              <tr key={row}>
                {head.map((_, column) => (
                  <td key={column} data-align={sides[column]}>
                    <InlineText content={cells[column]?.content ?? []} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <CopyTableButton readTable={readTable} />
    </div>
  );
}
