import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn.ts';

interface FailureButtonProps extends Omit<ComponentProps<'button'>, 'className'> {
  isMain: boolean;
}

export const FailureButton = ({ isMain, ...rest }: FailureButtonProps) => (
  <button
    type="button"
    className={cn(
      'group/failure failure-button-motion inline-flex h-32 items-center gap-6 rounded-pill px-14 text-small leading-22 font-medium whitespace-nowrap disabled:cursor-default disabled:opacity-60 motion-safe:enabled:active:scale-97',
      isMain ? 'bg-text text-page enabled:hover:bg-brightest' : 'bg-fill enabled:hover:bg-fill-strong',
    )}
    {...rest}
  />
);
