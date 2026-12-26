import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn.ts';

type PlainButtonProps = ComponentProps<'button'> & { isSmall?: boolean };

export const PlainButton = ({ isSmall, className, ...rest }: PlainButtonProps) => (
  <button
    type="button"
    className={cn(
      'level-motion min-h-32 rounded-button px-8 font-medium text-muted hover:text-brightest active:scale-96',
      isSmall ? 'text-action leading-20' : 'text-detail',
      className,
    )}
    {...rest}
  />
);
