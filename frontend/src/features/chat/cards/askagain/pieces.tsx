import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn.ts';

export const ReminderTitle = ({ children }: { children: string }) => (
  <h4 className="m-0 text-heading font-semibold tracking-ask text-pretty wrap-anywhere motion-safe:animate-lift-row">
    {children}
  </h4>
);

export const ReminderText = ({ isNew, children }: { isNew: boolean; children: string }) => (
  <p
    className={cn(
      'm-0 mt-2 text-pretty wrap-anywhere text-text-soft',
      isNew && 'motion-safe:animate-reminder-in',
    )}
  >
    {children}
  </p>
);

export const QuietButton = ({ className, ...rest }: ComponentProps<'button'>) => (
  <button
    type="button"
    className={cn(
      'min-h-32 rounded-button px-8 text-small leading-22 font-medium text-muted transition-[color] duration-120 ease-[ease] hover:text-brightest',
      className,
    )}
    {...rest}
  />
);
