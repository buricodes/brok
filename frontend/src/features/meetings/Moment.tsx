import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn.ts';

interface MomentProps extends Pick<ComponentProps<'button'>, 'onClick' | 'children' | 'aria-label'> {
  isChosen?: boolean;
}

export function Moment({ isChosen, ...rest }: MomentProps) {
  return (
    <button
      type="button"
      className={cn(
        'moment-motion min-h-24 flex-none rounded-mem px-8 text-start text-label leading-[inherit] tabular-nums',
        isChosen ? 'bg-pink-soft text-page' : 'bg-moment text-muted hover:bg-segment',
      )}
      {...rest}
    />
  );
}
