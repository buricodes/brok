import type { PropsWithChildren } from 'react';
import { cn } from '@/lib/cn.ts';

export const SmallTitle = ({ className, children }: PropsWithChildren<{ className?: string }>) => (
  <h3 className={cn('m-0 text-routine font-semibold tracking-lead wrap-anywhere', className)}>{children}</h3>
);
