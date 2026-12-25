import type { ComponentProps, PropsWithChildren } from 'react';
import { cn } from '@/lib/cn.ts';

type LinkButtonProps = Pick<ComponentProps<'button'>, 'onClick' | 'children'>;

export const LinkButton = (props: LinkButtonProps) => (
  <button
    type="button"
    className="min-h-36 px-8 text-text-soft transition-[color] duration-160 ease-[ease] hover:text-text"
    {...props}
  />
);

export const FilmHint = ({ className, ...rest }: ComponentProps<'p'>) => (
  <p className={cn('m-0 text-option text-pretty text-text-soft', className)} {...rest} />
);

export const FilmButtons = ({ children }: PropsWithChildren) => (
  <div className="mt-10 flex flex-wrap items-center gap-8">{children}</div>
);
