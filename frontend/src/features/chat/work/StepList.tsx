import type { ReactNode } from 'react';
import { cn } from '@/lib/cn.ts';

interface StepListProps {
  isLive?: boolean;
  children: ReactNode;
}

export const StepList = ({ isLive, children }: StepListProps) => (
  <div
    className={cn(
      "relative mt-6 flex flex-col before:absolute before:inset-y-12 before:left-[10.5px] before:w-px before:origin-top before:bg-work-line before:content-['']",
      isLive ? 'ml-34 before:animate-work-line' : 'ml-10',
    )}
  >
    {children}
  </div>
);
