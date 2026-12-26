import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn.ts';

const LOOKS = {
  plain: 'bg-undo hover:bg-raised-hover-strong',
  primary: 'bg-text text-page hover:bg-brightest',
  words: 'text-nav hover:text-brightest',
};
const SIZES = {
  usual: 'min-h-44 rounded-menu text-welcome-button',
  big: 'min-h-54 rounded-big text-welcome-big',
  tip: 'min-h-40 rounded-row text-welcome-tip',
  command: 'min-h-34 rounded-button text-welcome-command',
};
const PADDING = { usual: 'px-20', big: 'px-28', tip: 'px-17', command: 'px-13' };
const WORDS_PADDING = { usual: 'px-12', big: 'px-12', tip: '-ms-8 px-8', command: 'px-12' };

interface ButtonProps extends Omit<ComponentProps<'button'>, 'type' | 'className'> {
  look?: keyof typeof LOOKS;
  size?: keyof typeof SIZES;
  isFirstStop?: boolean;
}

export function Button({ look = 'plain', size = 'usual', isFirstStop, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      data-first-stop={isFirstStop || undefined}
      className={cn(
        'group/button inline-flex items-center justify-center gap-9 font-semibold whitespace-nowrap',
        'welcome-press-motion active:scale-96 disabled:pointer-events-none disabled:opacity-50',
        SIZES[size],
        look === 'words' ? WORDS_PADDING[size] : PADDING[size],
        LOOKS[look],
      )}
      {...rest}
    />
  );
}
