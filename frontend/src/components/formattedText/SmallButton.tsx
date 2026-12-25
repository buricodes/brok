import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn.ts';

export const SMALL_BUTTON =
  'wordy-motion-quick min-h-30 flex-none rounded-button px-9 text-note font-medium text-text-soft active:scale-96 hover:bg-code-button hover:text-text';

export const SmallButton = ({ className, ...rest }: ComponentProps<'button'>) => (
  <button type="button" className={cn(SMALL_BUTTON, className)} {...rest} />
);
