import type { ReactNode } from 'react';
import { Rolling } from './Rolling.tsx';

interface SectionProps {
  name: string;
  glideName?: string;
  count?: number;
  isDay?: boolean;
  children: ReactNode;
}

export function Section({ name, glideName, count, isDay = false, children }: SectionProps) {
  return (
    <section className={isDay ? 'mt-26' : 'mt-36'}>
      <h2 data-rises data-glide={glideName} className="m-0 w-fit text-control font-semibold">
        {name}
        {count !== undefined && (
          <span className="ms-7 font-normal text-dim tabular-nums">
            <Rolling>{count}</Rolling>
          </span>
        )}
      </h2>
      <div>{children}</div>
    </section>
  );
}
