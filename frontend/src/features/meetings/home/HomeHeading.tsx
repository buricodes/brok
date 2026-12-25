import type { PropsWithChildren, ReactNode } from 'react';
import { cn } from '@/lib/cn.ts';

interface HomeHeadingProps extends PropsWithChildren {
  title: string;
  above?: ReactNode;
  below?: string;
}

export function HomeHeading({ title, above, below, children }: HomeHeadingProps) {
  return (
    <div className="flex flex-wrap items-start gap-24">
      <div className="min-w-260 flex-1">
        {above && <div className="text-detail font-semibold text-pink-soft tabular-nums">{above}</div>}
        <h2 className="m-0 text-meeting font-semibold tracking-meeting text-balance">{title}</h2>
        {below && <p className={cn('m-0 mt-6 text-pretty text-dim', !!above && 'tabular-nums')}>{below}</p>}
      </div>
      {children}
    </div>
  );
}
