import type { ReactNode } from 'react';
import { cn } from '@/lib/cn.ts';

export const Actions = ({ children }: { children: ReactNode }) => (
  <div className="mt-14 flex flex-wrap items-center gap-8">{children}</div>
);

export const Fault = ({ children }: { children: string }) => (
  <p role="alert" className="m-0 mb-8 wrap-anywhere text-card-fault">
    {children}
  </p>
);

export const SmallNote = ({ className, children }: { className?: string; children: string }) => (
  <p className={cn('m-0 text-note leading-19 wrap-anywhere text-text-quiet', className)}>{children}</p>
);

export const CardTitle = ({ className, children }: { className: string; children: ReactNode }) => (
  <h4
    role="status"
    className={cn('m-0 flex items-center gap-8 font-semibold tracking-ask wrap-anywhere', className)}
  >
    {children}
  </h4>
);
