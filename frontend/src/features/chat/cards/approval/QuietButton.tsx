import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn.ts';

export const PINK_FOCUS =
  'focus-visible:rounded-small focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-soft';

export const QuietButton = (props: Omit<ComponentProps<'button'>, 'type' | 'className'>) => (
  <button
    type="button"
    className={cn(
      'link-motion min-h-32 rounded-button px-8 text-detail leading-22 font-medium text-muted hover:text-brightest active:scale-96',
      PINK_FOCUS,
    )}
    {...props}
  />
);
