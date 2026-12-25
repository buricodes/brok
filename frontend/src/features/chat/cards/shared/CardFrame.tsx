import type { ComponentProps, ReactNode } from 'react';
import { TeamFace } from '@/components/TeamFace.tsx';
import { cn } from '@/lib/cn.ts';
import type { ChatAround } from '../../chat.ts';

interface CardFrameProps extends Omit<ComponentProps<'div'>, 'className'> {
  around: ChatAround;
  isFaceNew?: boolean;
  look?: string;
  children: ReactNode;
}

export const CardFrame = ({ around, isFaceNew, look, children, ...rest }: CardFrameProps) => (
  <div className={cn('card-buttons still-card my-14 flex items-start gap-14 pt-10 pb-2', look)} {...rest}>
    <div className={cn('mt-1 size-32 flex-none max-card:hidden', isFaceNew && 'animate-lift')}>
      <TeamFace mate={around.bot} mainBot={around.mainBot} size={32} />
    </div>
    <div className="max-w-card min-w-0 flex-1 text-card">{children}</div>
  </div>
);
