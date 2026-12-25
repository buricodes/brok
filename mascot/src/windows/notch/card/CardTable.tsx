import { Press } from '../parts/Button.tsx';
import { sortTable } from './cardActions.ts';
import { sortedRows } from './tables.ts';
import type { CardTable as Table, TableOrder } from './types.ts';

export const CardTable = ({ table, order }: { table: Table; order?: TableOrder }) => (
  <div className="tb">
    <table>
      <thead>
        <tr>
          {table.columns.map((name, place) => (
            <Heading
              key={place}
              name={name}
              place={place}
              direction={order?.column === place ? order.direction : undefined}
            />
          ))}
        </tr>
      </thead>
      <tbody>
        {sortedRows(table, order).map((row, place) => (
          <tr key={place}>
            {row.map((cell, column) => (
              <td key={column} title={String(cell)}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const SIGNS = { 1: { order: 'ascending', arrow: '↑' }, [-1]: { order: 'descending', arrow: '↓' } } as const;

interface HeadingProps {
  name: string;
  place: number;
  direction?: 1 | -1;
}
function Heading({ name, place, direction }: HeadingProps) {
  const sign = direction && SIGNS[direction];
  return (
    <th aria-sort={sign ? sign.order : 'none'}>
      <Press onPress={() => sortTable(place)}>
        {name}
        <i aria-hidden="true">{sign ? sign.arrow : ''}</i>
      </Press>
    </th>
  );
}
