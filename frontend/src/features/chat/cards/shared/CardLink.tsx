import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn.ts';

export const CardLink = ({ className, ...rest }: ComponentProps<'button'>) => (
  <button
    type="button"
    className={cn(
      'link-motion min-h-32 rounded-button px-8 text-small leading-22 font-medium text-muted active:scale-96 enabled:hover:text-brightest',
      className,
    )}
    {...rest}
  />
);
