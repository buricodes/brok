import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn.ts';

const BOX = 'w-simple-card max-w-full rounded-bubble bg-raised px-16 py-14';

export const CardRow = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-col items-start pt-10 pb-2">{children}</div>
);

export const CardBox = ({ children }: { children: ReactNode }) => (
  <CardRow>
    <div className={BOX}>{children}</div>
  </CardRow>
);

export const CardForm = ({ children, ...rest }: Pick<ComponentProps<'form'>, 'children' | 'onSubmit'>) => (
  <CardRow>
    <form className={BOX} {...rest}>
      {children}
    </form>
  </CardRow>
);

export const CardTitle = ({ children }: { children?: string }) => (
  <h4 className="m-0 mb-4 text-control font-semibold">{children}</h4>
);

export const CardText = ({ children }: { children?: string }) => (
  <p className="m-0 mb-10 text-control whitespace-pre-wrap text-text-soft">{children}</p>
);

interface CardPartProps {
  children: ReactNode;
  className?: string;
}

export const CardNote = ({ children, className }: CardPartProps) => (
  <div className={cn('text-small leading-22 text-text-quiet', className)}>{children}</div>
);

export const CardButtons = ({ children, className }: CardPartProps) => (
  <div className={cn('flex flex-wrap gap-8', className)}>{children}</div>
);

export const CARD_FIELD =
  'w-full rounded-field border border-solid border-line bg-fill-faint px-10 py-7 text-control leading-22 outline-none';
export const CARD_FIELD_FOCUS = 'focus:border-fill-strong';
