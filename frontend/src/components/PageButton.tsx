import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn.ts';

const FILLED = 'h-32 rounded-field px-14 text-detail font-medium disabled:cursor-default disabled:opacity-45';
const LINK = 'link-motion rounded-field text-note font-medium active:scale-96';

const LOOKS = {
  plain: cn(FILLED, 'bg-fill hover:bg-fill-strong'),
  main: cn(FILLED, 'bg-text text-page hover:bg-brightest'),
  link: cn(LINK, 'min-h-32 px-10 text-muted hover:text-brightest'),
  sentence: cn(LINK, 'min-h-24 px-4 text-pink-soft hover:text-brightest'),
  hint: cn(
    LINK,
    'min-h-28 px-4 text-bright underline decoration-underline-faint underline-offset-3 hover:text-brightest',
  ),
};
export type ButtonLook = keyof typeof LOOKS;

interface PageButtonProps extends ComponentProps<'button'> {
  look?: ButtonLook;
}

export function PageButton({ look = 'plain', className, ...rest }: PageButtonProps) {
  return <button type="button" className={cn(LOOKS[look], className)} {...rest} />;
}
