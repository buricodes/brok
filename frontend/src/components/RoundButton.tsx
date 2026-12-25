import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn.ts';

interface RoundButtonProps extends Omit<ComponentProps<'button'>, 'className' | 'type'> {
  label: string;
  isRaised?: boolean;
}

export const RoundButton = ({ label, title = label, isRaised, ...rest }: RoundButtonProps) => (
  <button
    type="button"
    aria-label={label}
    title={title}
    className={cn(
      'grid flex-none place-items-center rounded-half text-text',
      isRaised ? 'size-36 bg-raised hover:bg-raised-hover' : 'size-32 hover:bg-raised',
    )}
    {...rest}
  />
);
