import type { ReactNode } from 'react';
import { SoftButton, type SoftButtonProps } from '@/components/SoftButton.tsx';
import { cn } from '@/lib/cn.ts';

export const Title = ({ role, children }: { role?: 'status'; children: string }) => (
  <h1 role={role} className="m-0 mt-26 text-title font-semibold tracking-title text-balance wrap-anywhere">
    {children}
  </h1>
);

export const Note = ({ isFarther, children }: { isFarther?: boolean; children: ReactNode }) => (
  <p className={cn('m-0 text-pretty text-dim', isFarther ? 'mt-12' : 'mt-4')}>{children}</p>
);

export const Actions = ({ children }: { children: ReactNode }) => (
  <div className="mt-22 flex flex-wrap items-center gap-8">{children}</div>
);

export const PressButton = (props: Omit<SoftButtonProps, 'className'>) => (
  <SoftButton
    className={cn(
      'press-motion flex-initial! items-center-safe! enabled:active:scale-96',
      props.look === 'primary' ? 'hover:bg-brightest' : 'hover:bg-fill-strong',
    )}
    {...props}
  />
);
