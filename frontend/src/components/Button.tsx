import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn.ts';

const SHAPE = cn(
  'press-motion inline-flex flex-none items-center justify-center gap-7 rounded-field',
  'tracking-control',
);

const LOOKS = {
  plain: 'bg-button font-semibold enabled:hover:bg-button-hover disabled:text-disabled',
  primary: 'bg-text font-semibold text-page enabled:hover:bg-brightest disabled:bg-text/69',
  quiet: 'bg-transparent font-strong text-muted enabled:hover:bg-chip disabled:text-disabled',
  danger: 'bg-button font-semibold text-problem enabled:hover:bg-button-hover disabled:text-disabled',
};

const SIZES = {
  regular: 'min-h-32 px-13 text-action whitespace-nowrap',
  wide: 'min-h-32 min-w-128 px-13 text-action whitespace-nowrap',
  steady: 'min-h-32 min-w-138 px-13 text-action whitespace-nowrap',
  line: '-my-2 min-h-28 px-13 text-action whitespace-nowrap',
  tall: 'min-h-40 px-20 text-action whitespace-nowrap',
  icon: 'size-36 text-action',
  field: 'min-h-34 px-13 text-action whitespace-nowrap',
  answer: 'min-h-32 max-w-full shrink px-13 py-6 text-start text-action whitespace-normal',
  large: 'min-h-42 px-20 py-8 text-center text-control whitespace-normal',
};

interface ButtonProps extends Omit<ComponentProps<'button'>, 'type' | 'className'> {
  look?: keyof typeof LOOKS;
  size?: keyof typeof SIZES;
}

export function Button({ look = 'plain', size = 'regular', ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      className={cn(SHAPE, SIZES[size], 'enabled:active:scale-96 disabled:cursor-default', LOOKS[look])}
      {...rest}
    />
  );
}

export function ButtonLink(props: Pick<ComponentProps<'a'>, 'href' | 'children'>) {
  return (
    <a
      target="_blank"
      rel="noreferrer"
      className={cn(
        SHAPE,
        SIZES.regular,
        'bg-button font-semibold text-text no-underline hover:bg-button-hover active:scale-96',
      )}
      {...props}
    />
  );
}
