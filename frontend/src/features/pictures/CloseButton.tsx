import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn.ts';

type CloseButtonProps = Pick<ComponentProps<'button'>, 'ref' | 'onClick' | 'className'> & {
  cross: string;
};

export const CloseButton = ({ className, cross, ...rest }: CloseButtonProps) => (
  <button
    type="button"
    aria-label="Close"
    title="Close"
    className={cn(
      'grid size-36 place-items-center rounded-half bg-raised text-text hover:bg-raised-hover',
      className,
    )}
    {...rest}
  >
    <CrossIcon className={cross} />
  </button>
);

export const CrossIcon = ({ className }: { className: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M7 7l10 10M17 7 7 17" />
  </svg>
);
