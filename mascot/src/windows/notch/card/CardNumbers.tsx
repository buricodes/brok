import { withUnit } from './tables.ts';
import type { CardNews } from './types.ts';

const LEAST_BAR = 2;
const NOTHING = 1e-9;

export const CardMetrics = ({ metrics }: { metrics: NonNullable<CardNews['metrics']> }) => (
  <div className="mt">
    {metrics.map(({ label, value, note }) => (
      <div key={label} title={[label, value, note].filter(Boolean).join('\n')}>
        <span>{label}</span>
        <b>{value}</b>
        {note && <em>{note}</em>}
      </div>
    ))}
  </div>
);

interface CardBarsProps {
  bars: NonNullable<CardNews['bars']>;
  unit?: string;
}
export function CardBars({ bars, unit }: CardBarsProps) {
  const top = Math.max(...bars.map(({ value }) => Math.abs(value)), NOTHING);
  return (
    <div className="br">
      {bars.map(({ label, value }) => (
        <div key={label}>
          <span title={label}>{label}</span>
          <i>
            <u style={{ width: `${Math.max(LEAST_BAR, (Math.abs(value) / top) * 100)}%` }} />
          </i>
          <b>{withUnit(value, unit)}</b>
        </div>
      ))}
    </div>
  );
}
